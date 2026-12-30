// vendored from obsidian-kit@0.172.0, src/apps/drawpad/obsidian/note-link.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Der Link zu einer neuen Skizze in der Notiz, aus der sie gezeichnet wird: einfügen, sobald die Datei entsteht, und beim Verwerfen wieder herausnehmen. Zwischen dem Auslösen und dem Schreiben vergehen
 *  Sekunden bis Stunden; die Ansicht kann die Notiz wechseln, ein Abgleich kann sie ändern. Deshalb merkt sich `NoteLink` den Text samt Stelle, sucht sie beim Schreiben wieder (`placeAfterChange`) und schreibt
 *  über `editConfirmed`: offener Editor zuerst, sonst die Datei (auch im Lesemodus), erst, wenn Obsidian die Notiz fertig geladen und gesichert hat, und als geschrieben gilt nur, was auf der Platte steht. */
import type { App, Editor, MarkdownView, TFile } from "obsidian";
import { NoteNotSavedError } from "../../../kit-obsidian/edit-note";
import { obsidianWritePorts } from "../../../kit-obsidian/write-ports";
import { insertAtCursor, NestedFenceError, UnclosedFenceError } from "../../../kit-obsidian/insert-at-cursor";
import { linkSourcesTo, type ResolvedLinks } from "../../../kit/link-sources";
import { linksToFile } from "../../../kit/link-retarget";
import { editConfirmed } from "../../../kit/edit-confirmed";
import { NoteBusyError, plainNoteText, swappedText } from "../../../kit/note-edit";
import { placeAfterChange } from "../../../kit/place-after-change";
import { offsetOfPos, posOfOffset, type EditorPos } from "../../../kit/editor-span";
import { occursOnce, replaceOnce } from "../../../kit/replace-span";

/** Eine Stelle in genau diesem Text. */
interface Place { text: string; offset: number }

/** Eine Skizze, deren Link nicht sicher in der Notiz steht. `unsaved`: Er wurde eingefügt, aber nicht gesichert. `why` nennt die Notiz, wo es mehr zu sagen gibt. */
export interface Unlinked { sketch: TFile; unsaved: boolean; why: string | null }

/** So oft sieht das Verwerfen nach, wenn die Notiz umbenannt wird oder die Ansicht den Stand der Platte noch nicht kennt. */
const ROUNDS = 5;

export class NoteLink {
  private readonly made = new Map<TFile, Unlinked | null>();
  /** Was für eine Skizze in die Notiz kam: der Link, hinter Eigenschaften und Codeblöcken mit einem Zeilenumbruch davor. */
  private readonly written = new Map<TFile, string>();
  private inserting: Promise<void> = Promise.resolve();

  private constructor(private readonly app: App, readonly note: TFile, private place: Place | null) {}

  /** Die Notiz in `view` mit der Schreibmarke (bei einer Auswahl deren Ende); `null` ohne Notiz. */
  static at(app: App, view: MarkdownView | null): NoteLink | null {
    if (view === null || view.file === null) return null;
    const text = view.editor.getValue();
    const offset = offsetOfPos(text, view.editor.getCursor("to"));
    // Im Lesemodus zählt die Schreibmarke des verborgenen Editors. Steht sie am Anfang, hat sie dort meist niemand gesetzt: So öffnet Obsidian jede Notiz.
    const chosen = view.getMode() === "source" || offset !== 0;
    return new NoteLink(app, view.file, offset === null || !chosen || switching(app, view) ? null : { text, offset });
  }

  /** Setzt die Einbettung an die gemerkte Stelle. Läuft im Hintergrund: Das Fenster zeichnet und sichert weiter, `unlinked` und `release` warten darauf. */
  insert(sketch: TFile): void {
    this.made.set(sketch, { sketch, unsaved: false, why: null });
    this.inserting = this.inserting.then(async () => { this.made.set(sketch, await this.write(sketch)); }).catch(() => undefined);
  }

  /** Die angelegten Skizzen, deren Link nicht sicher in der Notiz steht. */
  async unlinked(): Promise<Unlinked[]> {
    await this.inserting;
    return [...this.made.values()].filter((x) => x !== null);
  }

  /** Nimmt den Link wieder heraus. `null`: Kein Link zeigt mehr auf die Skizze, sie darf in den Papierkorb. Sonst der Name der Notiz, in der noch einer steht oder stehen kann. */
  async release(sketch: TFile): Promise<string | null> {
    await this.inserting;
    const { app, note } = this;
    const [other] = linkSourcesTo((app.metadataCache as { resolvedLinks?: ResolvedLinks }).resolvedLinks, (target) => target === sketch.path, { skip: (source) => source === note.path }).keys();
    if (other !== undefined) return other.slice(other.lastIndexOf("/") + 1).replace(/\.md$/i, "");
    return (await this.takeOut(sketch)) ? null : note.basename;
  }

  /** `null`: Der Link steht in der Notiz auf der Platte. */
  private async write(sketch: TFile): Promise<Unlinked | null> {
    const { place } = this;
    const missing: Unlinked = { sketch, unsaved: false, why: null };
    if (place === null) return missing;
    const link = this.linkTo(sketch);
    const result = await editConfirmed(obsidianWritePorts(this.app), this.note.path, (current) => {
      const now = plainNoteText(current);
      const at = placeAfterChange(place.text, place.offset, now);
      const put = at === null ? null : insertInto(now, at, link);
      return { outcome: put, next: put === null ? null : swappedText(current, put.text) };
    });
    if (result.kind === "error") {
      if (result.reason === "write-failed") return { sketch, unsaved: true, why: new NoteNotSavedError(this.note.path, result.error).message };
      return result.error instanceof NoteBusyError ? { ...missing, why: result.error.message } : missing;
    }
    if (result.outcome === null) return missing;
    // Eine zweite Datei derselben Sitzung (die erste wurde anderswo geändert) kommt hinter die erste.
    this.place = result.outcome;
    this.written.set(sketch, result.outcome.put);
    return result.persisted ? null : { sketch, unsaved: true, why: new NoteNotSavedError(this.note.path).message };
  }

  private async takeOut(sketch: TFile): Promise<boolean> {
    const { app, note } = this;
    const ports = obsidianWritePorts(app);
    for (let i = 0; i < ROUNDS; i++) {
      const { path } = note;
      const link = this.linkTo(sketch);
      const result = await editConfirmed(ports, path, (current) => {
        const now = plainNoteText(current);
        if (!now.includes(link)) return { outcome: !linksToFile(now, sketch.path), next: null };
        const next = occursOnce(now, link) ? this.without(now, link, sketch) : null;
        if (next === null || linksToFile(next, sketch.path)) return { outcome: false, next: null };
        return { outcome: true, next: swappedText(current, next) };
      });
      // Mit einer gelöschten Notiz ist auch der Link weg. Obsidian führt eine umbenannte unter demselben `TFile` weiter: Dort steht der Link noch.
      if (app.vault.getAbstractFileByPath(note.path) !== note) return true;
      if (note.path !== path) continue;
      if (result.kind === "error" || !result.outcome) return false;
      // Der Editor allein genügt nicht: Kam der Link über die Datei hinein, zeigt ihn die Ansicht erst nach dem Nachladen.
      let disk: string;
      try { disk = await ports.vault.read(path); } catch { continue; }
      if (!linksToFile(disk, sketch.path)) return true;
      if (!result.persisted) return false;
    }
    return false;
  }

  /** `now` ohne den Link; den Zeilenumbruch, der mit ihm hineinkam, nur, wenn der Link allein in seiner Zeile steht: Sonst rückte der Text dahinter an die Zeile darüber, etwa an das Ende der Eigenschaften. */
  private without(now: string, link: string, sketch: TFile): string | null {
    const after = now[now.indexOf(link) + link.length];
    const own = this.written.get(sketch)?.startsWith("\n") === true && (after === undefined || after === "\n");
    return (own ? replaceOnce(now, `\n${link}`, "") : null) ?? replaceOnce(now, link, "");
  }

  /** `![[Skizze …]]` im Linkformat aus Obsidians Einstellung, mit den jetzigen Namen von Notiz und Skizze. */
  private linkTo(sketch: TFile): string {
    const text = this.app.fileManager.generateMarkdownLink(sketch, this.note.path);
    return text.startsWith("!") ? text : `!${text}`;
  }
}

/** Wechselt der Reiter gerade die Notiz, gehören Text und Schreibmarke womöglich noch zur vorigen. `working` steht nicht in Obsidians Typen; `data` ist `null`, solange die Notiz lädt. */
function switching(app: App, view: MarkdownView): boolean {
  const leaf = app.workspace.getLeavesOfType("markdown").find((l) => l.view === view) as { working?: unknown } | undefined;
  return leaf?.working === true || (view.data as unknown) === null;
}

/** `insertAtCursor` auf einem Text: dieselben Regeln für Eigenschaften, Codeblöcke und Tabellenzellen wie im Editor. `null`, wenn dort nichts eingefügt werden darf; sonst der neue Text, das Ende des Eingefügten
 *  und das Eingefügte selbst. */
function insertInto(text: string, offset: number, link: string): (Place & { put: string }) | null {
  let done: (Place & { put: string }) | null = null;
  const editor = {
    getValue: () => text,
    somethingSelected: () => false,
    getCursor: () => posOfOffset(text, offset),
    replaceRange: (put: string, pos: EditorPos) => {
      const at = offsetOfPos(text, pos) ?? offset;
      done = { text: text.slice(0, at) + put + text.slice(at), offset: at + put.length, put };
    },
  };
  try {
    insertAtCursor({ editor: editor as unknown as Editor }, link, { inline: true });
  } catch (error) {
    if (error instanceof UnclosedFenceError || error instanceof NestedFenceError) return null;
    throw error;
  }
  return done;
}

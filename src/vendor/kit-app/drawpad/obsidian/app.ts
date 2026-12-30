// vendored from obsidian-kit@0.172.0, src/apps/drawpad/obsidian/app.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Ablauf von DrawPad (Spec § 3, 4.4, 5, 6): lädt die Einstellungen, setzt die Plugin-API v1 (`plugin.api = { version: 1, requestSketch }`), meldet Befehle, Seitenleisten-Symbol, Editor- und Dateimenü,
 *  den Knopf an der Einbettung und den Einstellungs-Tab an. Die Fläche und das Fenster sind Kit-Bausteine (`openSketchOutcome`); DrawPad trägt die Einstellungen, die Ablage und die Verdrahtung mit der Notiz.
 *
 *  **Neue Skizze** legt die Datei erst beim ersten Speichern an und setzt dann den Link (`generateMarkdownLink`, als Einbettung) an der Cursorstelle der offenen Notiz ein (`NoteLink`); lässt sich die Stelle
 *  nicht sicher wiederfinden, nennt eine Meldung den Pfad der Skizze. Verwerfen entfernt erst den Link, dann die Datei; kann noch ein Link stehen, bleibt auch die Skizze. Ohne offene Notiz entsteht nur die Datei.
 *  **Weiterzeichnen** liest die Datei mit `readSketchSvg` (das Fenster tut es): fremdes oder verändertes SVG wird NIE überschrieben, DrawPad meldet es und bietet „Als Vorlage für eine neue Skizze“ an (neue Datei,
 *  das alte Bild liegt als Hintergrund unter der Fläche, Spec § 3). **API:** `requestSketch(req)` wie im Vertrag `drawpad-provider`, mit den Einstellungen und der Ablage des Nutzers; der Abnehmer setzt keinen
 *  Link, das ist seine Sache. */
import { MarkdownView, Notice, Platform, TFile, type App, type Editor, type Menu, type Plugin } from "obsidian";
import { t } from "../../../kit/i18n";
import { isDrawPadApi, type DrawPadApi, type SketchRequest, type SketchResult } from "../../../kit/drawpad-provider";
import { confirmAction } from "../../../kit-obsidian/confirm";
import { pickNote } from "../../../kit-obsidian/pick-note";
import { openSketchOutcome, type OpenSketchModalOptions, type SketchForeignFile, type SketchOutcome } from "../../../kit-obsidian/sketch-modal";
import { loadSketchDevice, saveSketchDevice } from "../../../kit-obsidian/sketch-device";
import { pluginDir } from "../../../kit-obsidian/plugin-dir";
import { resolveLinkTarget } from "../../../kit-obsidian/resolve-link";
import { linkAtCursor } from "../core/markers";
import { DEFAULT_SETTINGS, loadSettings, resetSettings, toSurfaceOptions, withSetting, type DrawPadSettings } from "../core/settings";
import { isSvgPath } from "../../../kit/rel-path";
import { carriesDrawPadMetadata } from "../../../kit/sketch-svg";
import { installEmbedButtons } from "../../../kit-obsidian/embed-buttons";
import { NoteLink } from "./note-link";
import { ProbeWriter } from "./probe-writer";
import { constantPressure, observePressure, parsePressureSeen, type PressureSeen } from "../core/pressure";
import { DrawPadSettingTab } from "./settings-tab";

/** Gerätelokal (wie `sketch-device`): ob der Stift dieses Geräts nur einen Druckwert meldet, hängt am Gerät, nicht am Vault. */
const PRESSURE_KEY = "drawpad-pressure";

function platformLabel(): string {
  if (Platform.isIosApp) return Platform.isTablet ? "ipad" : "iphone";
  if (Platform.isAndroidApp) return "android";
  if (Platform.isMacOS) return "mac";
  if (Platform.isWin) return "windows";
  return Platform.isLinux ? "linux" : "desktop";
}

export class DrawpadApp {
  readonly app: App;
  settings: DrawPadSettings = { ...DEFAULT_SETTINGS };
  /** Die Plugin-API v1, auch unter `plugin.api`. */
  readonly api: DrawPadApi;
  private probes: ProbeWriter | null = null;

  private settingTab: DrawPadSettingTab | null = null;

  constructor(private readonly plugin: Plugin) {
    this.app = plugin.app;
    this.api = { version: 1, requestSketch: (req) => this.requestSketch(req) };
  }

  async load(): Promise<void> {
    this.settings = loadSettings(await this.plugin.loadData());
    (this.plugin as unknown as { api: DrawPadApi }).api = this.api;
    this.registerCommands();
    this.registerMenus();
    // Knopf an jeder eingebetteten `.svg` mit DrawPad-Metadaten (Spec § 4.4); Aussehen (≥ 44 px) steht in `styles.ts`. Der Knopf ist ein Hinweis, kein Urteil: ob die Datei unverändert ist, entscheidet `readSketchSvg` beim Öffnen.
    installEmbedButtons(this.plugin, {
      className: "okit-drawpad-embed-btn",
      hostClass: "okit-drawpad-embed",
      icon: "pencil",
      label: () => t("embed.continue"),
      extensions: ["svg"],
      contentMatches: carriesDrawPadMetadata,
      onClick: (file) => { void this.continueSketch(file); },
    });
    this.settingTab = new DrawPadSettingTab(this.app, this.plugin, this);
    this.plugin.addSettingTab(this.settingTab);
  }

  // ── Einstellungen ───────────────────────────────────────────────────────────────────────────────
  /** data.json kam von außen (Sync): derselbe Prüfweg wie beim Start; abhängige Zustände und der Einstellungs-Tab ziehen nach. */
  reloadSettings(data: Record<string, unknown>): void {
    Object.assign(this.settings, loadSettings(data));
    this.settingTab?.update();
  }

  async saveSettings(): Promise<void> {
    await this.plugin.saveData(this.settings);
  }

  async setSetting(key: keyof DrawPadSettings, value: unknown): Promise<void> {
    const next = withSetting(this.settings, key, value);
    if (next === this.settings) return;
    this.settings = next;
    if (key === "recordPressure") this.probes = null;
    await this.saveSettings();
  }

  async resetSettings(): Promise<void> {
    this.settings = resetSettings(this.settings);
    await this.saveSettings();
  }

  /** Die Finger-Einstellung dieses Geräts (nicht in `data.json`). */
  get finger(): ReturnType<typeof loadSketchDevice>["finger"] { return loadSketchDevice(this.app).finger; }
  setFinger(finger: ReturnType<typeof loadSketchDevice>["finger"]): void { saveSketchDevice(this.app, { finger }); }

  /** Der eine Druckwert, den der Stift dieses Geräts meldet, sonst `null` (die Einstellungen zeigen dann einen Hinweis). */
  get constantPressure(): number | null { return constantPressure(this.pressureSeen()); }

  /** Ein Gerätespeicher, der nicht liest, darf den Einstellungs-Tab nicht brechen: dann gibt es keinen Hinweis. */
  private pressureSeen(): PressureSeen {
    try { return parsePressureSeen(this.app.loadLocalStorage(PRESSURE_KEY)); } catch { return parsePressureSeen(null); }
  }

  private watchPressure(stroke: { pointerType: string; rawPressure: readonly number[] }): void {
    const before = this.pressureSeen();
    const next = observePressure(before, stroke);
    if (next === before) return;
    this.app.saveLocalStorage(PRESSURE_KEY, next);
    if ((constantPressure(next) === null) !== (constantPressure(before) === null)) this.settingTab?.update();
  }

  /** Name der Datei der Druckproben, soweit sie angelegt wird; die Einstellungs-Beschreibung nennt ihn. */
  probeFileHint(): string { return "druckproben-<…>.json"; }

  // ── Befehle und Menüs ───────────────────────────────────────────────────────────────────────────
  private registerCommands(): void {
    const p = this.plugin;
    p.addCommand({ id: "new-sketch", name: t("cmd.new"), icon: "pencil", callback: () => { void this.newSketch(); } });
    p.addCommand({ id: "continue-sketch", name: t("cmd.continue"), icon: "pencil-line", callback: () => { void this.pickAndContinue(); } });
    p.addCommand({
      id: "continue-selected-sketch", name: t("cmd.continueSelected"), icon: "pencil-line",
      editorCheckCallback: (checking: boolean, editor: Editor, view: MarkdownView | { file: TFile | null }) => {
        const file = view.file;
        const target = file === null ? null : this.sketchAtCursor(editor, file);
        if (target === null) return false;
        if (!checking) void this.continueSketch(target);
        return true;
      },
    });
    p.addRibbonIcon("pencil", t("cmd.new"), () => { void this.newSketch(); });
  }

  private registerMenus(): void {
    const ws = this.app.workspace;
    this.plugin.registerEvent(ws.on("editor-menu", (menu: Menu, _editor: Editor, _view: unknown) => {
      menu.addItem((i) => { i.setTitle(t("cmd.new")).setIcon("pencil").onClick(() => { void this.newSketch(); }); });
    }));
    this.plugin.registerEvent(ws.on("file-menu", (menu: Menu, file: unknown) => {
      if (!(file instanceof TFile) || !isSvgPath(file.path)) return;
      menu.addItem((i) => { i.setTitle(t("menu.continue")).setIcon("pencil-line").onClick(() => { void this.continueSketch(file); }); });
    }));
  }

  /** Die SVG-Datei, auf deren Link der Cursor steht (Metadaten-Cache: Links und Einbettungen), sonst `null`. */
  sketchAtCursor(editor: Editor, note: TFile): TFile | null {
    const cache = this.app.metadataCache.getFileCache(note);
    const entries = [...(cache?.embeds ?? []), ...(cache?.links ?? [])];
    const link = linkAtCursor(entries, editor.getCursor());
    if (link === null) return null;
    const hit = resolveLinkTarget(this.app, link, note.path, { extensions: ["svg"] });
    return hit.ok ? hit.file : null;
  }

  private async pickAndContinue(): Promise<void> {
    const file = await pickNote(this.app, { extensions: ["svg"] });
    if (file !== null) await this.continueSketch(file);
  }

  // ── Abläufe ─────────────────────────────────────────────────────────────────────────────────────
  private noteLink(): NoteLink | null {
    return NoteLink.at(this.app, this.app.workspace.getActiveViewOfType(MarkdownView));
  }

  /** Neue Skizze; mit `background` als Vorlage („Als Vorlage für eine neue Skizze“). Liefert das Ergebnis oder `null`. */
  async newSketch(extra: { background?: SketchRequest["background"] } = {}): Promise<SketchResult | null> {
    const link = this.noteLink();
    const req: SketchRequest = { caller: "drawpad", save: { notePath: link?.note.path ?? null }, ...(extra.background !== undefined ? { background: extra.background } : {}) };
    const out = await this.openOutcome(req, link);
    if (out.kind !== "done") return null;
    if (link !== null) await this.tellUnlinked(link);
    else if (out.result.file !== undefined) new Notice(t("notice.noteNotLinked", out.result.file.path));
    return out.result;
  }

  /** Sagt je Skizze ohne sicheren Link in der Notiz, wo sie liegt; `false`, wenn es nichts zu sagen gab. */
  private async tellUnlinked(link: NoteLink): Promise<boolean> {
    const missing = await link.unlinked();
    for (const { sketch, unsaved, why } of missing) {
      const what = unsaved ? t("notice.linkUnsaved", sketch.path) : t("notice.notLinked", sketch.path, link.note.basename);
      new Notice(why === null ? what : `${what} ${why}`);
    }
    return missing.length > 0;
  }

  /** Weiterzeichnen: das Fenster öffnet die Datei; fremd oder verändert → Angebot „Als Vorlage“. */
  async continueSketch(file: TFile): Promise<SketchResult | null> {
    const req: SketchRequest = { caller: "drawpad", save: { notePath: file.path, file: file.path } };
    return this.openWithTemplateOffer(req);
  }

  /** Der Anbieter-Aufruf aus dem Vertrag: dieselben Abläufe, ohne Link in einer Notiz. */
  async requestSketch(req: SketchRequest): Promise<SketchResult | null> {
    try { return await this.openWithTemplateOffer(req); } catch { return null; }
  }

  private async openWithTemplateOffer(req: SketchRequest): Promise<SketchResult | null> {
    const out = await this.openOutcome(req, null);
    if (out.kind === "done") return out.result;
    if (out.kind === "cancelled") return null;
    return this.offerTemplate(req, out.foreign);
  }

  /** Fremdes oder verändertes SVG: nie überschreiben; nach Bestätigung eine NEUE Skizze mit dem alten Bild als Hintergrund. */
  private async offerTemplate(req: SketchRequest, foreign: SketchForeignFile): Promise<SketchResult | null> {
    const yes = await confirmAction(this.app, { title: t("foreign.title"), message: t("foreign.message", foreign.file.name), confirmLabel: t("foreign.confirm"), cancelLabel: t("foreign.cancel"), warning: false });
    if (!yes) return null;
    const link = this.noteLink();
    const next: SketchRequest = {
      caller: req.caller,
      ...(req.frame !== undefined ? { frame: req.frame } : {}),
      background: { svg: foreign.text, ...(req.background?.opacity !== undefined ? { opacity: req.background.opacity } : {}) },
      save: { notePath: link?.note.path ?? (req.save !== false && req.save !== undefined ? req.save.notePath : null) },
      ...(req.signal !== undefined ? { signal: req.signal } : {}),
    };
    // Einen Link setzt nur DrawPad selbst; ein Abnehmer der API macht das mit dem Ergebnis.
    const own = req.caller === "drawpad" ? link : null;
    const out = await this.openOutcome(next, own);
    if (out.kind !== "done") return null;
    const told = own !== null && (await this.tellUnlinked(own));
    if (out.result.file !== undefined && !told) new Notice(t("notice.templateSaved", out.result.file.path));
    return out.result;
  }

  /** Öffnet das Fenster; mit `link` steht eine neue Skizze in der Notiz, sobald ihre Datei entsteht, und verschwindet beim Verwerfen zuerst dort. */
  private async openOutcome(req: SketchRequest, link: NoteLink | null): Promise<SketchOutcome> {
    const s = toSurfaceOptions(this.settings);
    const probe = this.settings.recordPressure ? this.probeWriter() : null;
    const opts: OpenSketchModalOptions = {
      ...req,
      reason: "drawpad",
      input: s.input,
      style: s.style,
      ...(s.paper === null ? { paper: null } : {}),
      ...(this.settings.folder !== "" ? { folder: this.settings.folder } : {}),
      ...(link === null ? {} : {
        onCreated: (sketch: TFile) => { link.insert(sketch); },
        beforeDiscard: async (sketch: TFile) => {
          const still = await link.release(sketch);
          if (still !== null) new Notice(t("notice.sketchKept", sketch.path, still));
          return still === null;
        },
      }),
      onRawStroke: (sample) => { this.watchPressure(sample); if (probe !== null) void probe.add(sample); },
    };
    const out = await openSketchOutcome(this.app, opts);
    if (out.kind === "cancelled" && out.untrashed !== undefined) new Notice(t("notice.notTrashed", out.untrashed.path));
    return out;
  }

  private probeWriter(): ProbeWriter {
    if (this.probes === null) {
      this.probes = new ProbeWriter({
        adapter: this.app.vault.adapter,
        dir: pluginDir(this.plugin),
        device: platformLabel(),
        onError: () => { /* die Messung ist freiwillig; ein Schreibfehler stört das Zeichnen nicht */ },
      });
    }
    return this.probes;
  }
}

export { isDrawPadApi };

// vendored from obsidian-kit@0.152.0, src/apps/drawpad/obsidian/embed-buttons.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Knopf an der Einbettung (Spec § 4.4): an jeder eingebetteten `.svg`, die DrawPad-Metadaten trägt, steht in Lese- und Live-Vorschau-Ansicht ein Knopf mit Stift-Symbol, der weiterzeichnet.
 *  Mindestens 44 px, `aria-label`, mit der Tastatur erreichbar (ein echter `button`). Die Notiz scrollt weiter frei: es gibt keinen Tipp-Handler auf dem Bild selbst, nur auf dem Knopf.
 *
 *  **Wie.** Ein Post-Processor sieht die Live-Vorschau nicht (dort sind Einbettungen Widgets des Editors); deshalb beobachtet je offener Markdown-Ansicht ein `MutationObserver` den Inhalt und
 *  sucht `.internal-embed[src]`. Eine Entprellung (`SCAN_DELAY_MS`) fasst die vielen Änderungen eines Zeichenvorgangs zusammen. **Erkennung gecacht** je Pfad und `mtime`: gelesen wird eine Datei nur,
 *  wenn sich ihr `mtime` geändert hat, und nur ihr Anfang wird geprüft (`carriesDrawPadMetadata`); beim Rendern fällt kein Lesen an. Der Knopf ist ein Hinweis der Oberfläche, kein Urteil: ob die
 *  Datei unverändert ist, entscheidet beim Öffnen `readSketchSvg`. */
import { MarkdownView, TFile, setIcon, setTooltip, type App, type Plugin, type WorkspaceLeaf } from "obsidian";
import { carriesDrawPadMetadata } from "../../../kit/sketch-svg";
import { resolveLinkTarget } from "../../../kit-obsidian/resolve-link";
import { isSvgPath, linkPathOf } from "../core/markers";

export const SCAN_DELAY_MS = 120;
export const EMBED_BUTTON_CLASS = "okit-drawpad-embed-btn";
const EMBED_HOST_CLASS = "okit-drawpad-embed";

export interface EmbedButtonsOptions {
  /** Der Text für `aria-label` und Tooltip, bei jedem Zeichnen frisch gelesen (Sprache). */
  label: () => string;
  /** Der Knopf wurde betätigt. */
  onContinue: (file: TFile) => void;
}

export class EmbedButtons {
  private readonly observed = new Map<HTMLElement, { observer: MutationObserver; timer: number | null }>();
  private readonly cache = new Map<string, { mtime: number; has: boolean }>();
  private stopped = false;

  constructor(private readonly app: App, private readonly opts: EmbedButtonsOptions) {}

  /** Meldet die Beobachtung an; die Abmeldung hängt an `plugin.register`. */
  start(plugin: Plugin): void {
    const reconcile = (): void => { this.reconcile(); };
    plugin.registerEvent(this.app.workspace.on("layout-change", reconcile));
    plugin.registerEvent(this.app.workspace.on("active-leaf-change", reconcile));
    plugin.register(() => { this.stop(); });
    this.app.workspace.onLayoutReady(reconcile);
  }

  stop(): void {
    this.stopped = true;
    for (const { observer, timer } of this.observed.values()) { observer.disconnect(); if (timer !== null) window.clearTimeout(timer); }
    this.observed.clear();
  }

  /** Beobachtet jede offene Markdown-Ansicht, vergisst geschlossene. Öffentlich für den Test. */
  reconcile(): void {
    if (this.stopped) return;
    const alive = new Set<HTMLElement>();
    this.app.workspace.iterateAllLeaves((leaf: WorkspaceLeaf) => {
      if (!(leaf.view instanceof MarkdownView)) return;
      const el = leaf.view.containerEl;
      alive.add(el);
      if (!this.observed.has(el) && typeof MutationObserver === "function") {
        const observer = new MutationObserver(() => { this.schedule(el, leaf.view as MarkdownView); });
        observer.observe(el, { childList: true, subtree: true });
        this.observed.set(el, { observer, timer: null });
      }
      this.schedule(el, leaf.view);
    });
    for (const [el, w] of [...this.observed]) if (!alive.has(el)) { w.observer.disconnect(); if (w.timer !== null) window.clearTimeout(w.timer); this.observed.delete(el); }
  }

  private schedule(el: HTMLElement, view: MarkdownView): void {
    const w = this.observed.get(el);
    if (w === undefined) return;
    if (w.timer !== null) window.clearTimeout(w.timer);
    w.timer = window.setTimeout(() => { w.timer = null; void this.scan(el, view.file?.path ?? ""); }, SCAN_DELAY_MS);
  }

  /** Setzt den Knopf an jede passende Einbettung in `root`. Öffentlich für den Test. */
  async scan(root: HTMLElement, sourcePath: string): Promise<void> {
    const embeds = Array.from(root.querySelectorAll<HTMLElement>(".internal-embed[src]"));
    for (const embed of embeds) {
      const src = embed.getAttribute("src") ?? "";
      // Vorfilter vor der Auflösung: ein Durchgang läuft bei jeder Änderung der Ansicht.
      if (!isSvgPath(linkPathOf(src)) || embed.querySelector(`.${EMBED_BUTTON_CLASS}`) !== null) continue;
      const hit = resolveLinkTarget(this.app, src, sourcePath, { extensions: ["svg"] });
      if (!hit.ok || !(await this.isDrawPadSketch(hit.file))) continue;
      const { file } = hit;
      if (this.stopped || embed.querySelector(`.${EMBED_BUTTON_CLASS}`) !== null) continue;
      this.addButton(embed, file);
    }
  }

  /** Trägt die Datei DrawPad-Metadaten? Ein Lesen je Pfad und `mtime`, nur der Anfang zählt. */
  async isDrawPadSketch(file: TFile): Promise<boolean> {
    const mtime = file.stat?.mtime ?? 0;
    const hit = this.cache.get(file.path);
    if (hit !== undefined && hit.mtime === mtime) return hit.has;
    let has = false;
    try { has = carriesDrawPadMetadata(await this.app.vault.cachedRead(file)); } catch { has = false; }
    this.cache.set(file.path, { mtime, has });
    return has;
  }

  private addButton(embed: HTMLElement, file: TFile): void {
    embed.addClass(EMBED_HOST_CLASS);
    const label = this.opts.label();
    const btn = embed.createEl("button", { cls: `${EMBED_BUTTON_CLASS} clickable-icon`, attr: { type: "button", "aria-label": label } });
    setIcon(btn, "pencil");
    setTooltip(btn, label);
    btn.addEventListener("click", (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.opts.onContinue(file);
    });
  }
}

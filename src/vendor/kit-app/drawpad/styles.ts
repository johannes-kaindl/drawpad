// vendored from obsidian-kit@0.171.1, src/apps/drawpad/styles.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Das Stylesheet von DrawPad ('DRAWPAD_CSS'): die Regeln des Knopfs an der Einbettung und, wortgleich, jede Kit-Konstante '*_CSS', die die Importmenge von 'index.ts' erreicht (Fläche und Fenster der Skizze, Segment-Schalter, Einstellungs-Übersicht und was sie nach sich zieht).
 *  Das Plugin kopiert den Text in seine 'styles.css'; 'tests/apps/app-css-closure.test.ts' hält die Kit-Blöcke gegen die Konstanten (ändert sich eine, wird er rot, dann neu erzeugen). Die Konstante bleibt ein reines Literal ('tests/kit-css-literal.test.ts'). */
export const DRAWPAD_CSS = `/* DrawPad — eigenes Stylesheet (Präfix okit-drawpad-). Nur Theme-Variablen, keine Vorrang-Markierung (UI-STANDARD §3). */
/* Der Knopf an der Einbettung: Stift-Symbol unten links im Bild (oben rechts liegt Obsidians Bearbeiten-Knopf), mindestens 44 px, mit der Tastatur erreichbar; das Bild selbst fängt nichts. */
.internal-embed.okit-drawpad-embed { position: relative; }
/* Lesesicht: dort ist die Einbettung ein Inline-Span, an dem ein absolut gesetzter Knopf unter dem Bild landet (gemessen 2026-12-11, Obsidian 1.15.1: 344 px unter der Oberkante); als Inline-Block umschließt der Span das Bild. Die Live-Vorschau trägt einen Block und bleibt unberührt. */
span.internal-embed.okit-drawpad-embed { display: inline-block; max-width: 100%; }
.okit-drawpad-embed-btn.clickable-icon { position: absolute; bottom: var(--size-4-2); inset-inline-start: var(--size-4-2); display: inline-flex; align-items: center; justify-content: center; min-width: calc(var(--size-4-10) + var(--size-4-1)); min-height: calc(var(--size-4-10) + var(--size-4-1)); background: var(--background-primary); color: var(--text-normal); border: 1px solid var(--background-modifier-border); border-radius: var(--radius-m); box-shadow: var(--shadow-s); cursor: pointer; }
.is-mobile button.clickable-icon.okit-drawpad-embed-btn { min-width: calc(var(--size-4-10) + var(--size-4-1)); min-height: calc(var(--size-4-10) + var(--size-4-1)); }
.okit-drawpad-embed-btn.clickable-icon:hover { background: var(--background-modifier-hover); }
.okit-drawpad-embed-btn.clickable-icon:focus-visible { outline: 2px solid var(--text-normal); outline-offset: 2px; }

/* Kit: SEGMENTED_CONTROL_CSS */
.okit-segmented {
  display: inline-flex; flex-wrap: nowrap; align-items: stretch;
  border: 1px solid var(--background-modifier-border); border-radius: var(--radius-s);
  background: var(--background-secondary); overflow: hidden;
}
.okit-segmented-btn {
  flex: 0 0 auto; margin: 0; padding: var(--size-2-1) var(--size-4-2);
  border: 0; border-radius: 0; box-shadow: none;
  background: transparent; color: var(--text-muted);
  font-size: var(--font-ui-small); cursor: var(--cursor);
}
.okit-segmented-btn + .okit-segmented-btn { border-inline-start: 1px solid var(--background-modifier-border); }
.okit-segmented-btn:hover { background: var(--background-modifier-hover); color: var(--text-normal); }
/* Der gewählte Knopf unterscheidet sich im Schnitt UND durch die Fläche, nicht nur durch Farbe (WCAG 1.4.1). */
.okit-segmented-btn.is-active {
  background: var(--background-primary); color: var(--text-normal); font-weight: var(--font-semibold);
  box-shadow: inset 0 -2px 0 var(--interactive-accent);
}
.okit-segmented-btn:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -2px; }
.okit-segmented-btn:disabled { color: var(--text-faint); cursor: not-allowed; }
/* Am Telefon eine Tippfläche von mindestens 44 px (Welle 38, K4; vorher rund 21 px bei allen Trägern). Drei Selektorteile mit Element: die Kit-Mobilregel, damit Obsidians Knopfregeln am Telefon nicht gewinnen. */
.is-mobile .okit-segmented button.okit-segmented-btn {
  min-height: calc(var(--size-4-10) + var(--size-4-1));
  min-width: calc(var(--size-4-10) + var(--size-4-1));
  padding-inline: var(--size-4-3);
}
/* Obsidian zieht die Knöpfe einer Einstellungszeile am Telefon (.is-phone .modal) und in einem Behälter bis 400 px (Containerabfrage, auch am Desktop) auf volle Breite. Im Schalter mit overflow hidden lag damit der zweite Knopf außerhalb des Rahmens. Fünf Klassenteile gewinnen gegen beide Obsidian-Regeln (je vier). */
.setting-item .setting-item-control .okit-segmented[role="radiogroup"] button.okit-segmented-btn { width: auto; max-width: none; }
/* Reicht in der gestapelten Zeile die Breite nicht, bricht der Schalter in weitere Reihen um: jede Beschriftung bleibt ganz, nur eine, die allein nicht in die Zeile passt, bricht an Wortgrenzen. Die breite Zeile am Desktop bleibt unberührt. Die Trennlinien liegen oben und vorn an jedem Knopf; die am Rand liegenden schneidet der Rahmen ab. */
.is-phone .modal .setting-item .setting-item-control .okit-segmented[role="radiogroup"] { flex-wrap: wrap; max-width: 100%; }
.is-phone .modal .setting-item .setting-item-control .okit-segmented[role="radiogroup"] button.okit-segmented-btn {
  flex: 1 1 auto; height: auto; white-space: normal; overflow-wrap: break-word; line-height: var(--line-height-tight); text-align: center;
  border-block-start: 1px solid var(--background-modifier-border); border-inline-start: 1px solid var(--background-modifier-border); margin-block-start: -1px; margin-inline-start: -1px;
}
/* Die Schwelle liegt bei 500 px, nicht bei Obsidians 400: darüber stapelt Obsidian die Zeile nicht, und drei lange Beschriftungen ragten bis rund 480 px aus ihr heraus (gemessen 1.15.1: 66 px bei 410, 26 px bei 450). */
@container (max-width: 500px) {
  .setting-item .setting-item-control .okit-segmented[role="radiogroup"] { flex-wrap: wrap; max-width: 100%; }
  .setting-item .setting-item-control .okit-segmented[role="radiogroup"] button.okit-segmented-btn {
    flex: 1 1 auto; height: auto; white-space: normal; overflow-wrap: break-word; line-height: var(--line-height-tight); text-align: center;
    border-block-start: 1px solid var(--background-modifier-border); border-inline-start: 1px solid var(--background-modifier-border); margin-block-start: -1px; margin-inline-start: -1px;
  }
  body:not(.is-mobile) .setting-item .setting-item-control .okit-segmented[role="radiogroup"] button.okit-segmented-btn { min-height: var(--input-height); }
}
/* Kit: SETTING_BODY_HOST_CSS */
/* Der Wirt steht in der Kartengruppe wie eine Zeile: seitlicher Abstand und Trennlinie wie bei den Nachbarn. flow-root hält die Abstände der Kinder im Wirt. */
.setting-group .okit-setting-body:not(.setting-item) { display: flow-root; position: relative; padding-inline: var(--setting-items-padding-x); }
.setting-group .okit-setting-body:not(.setting-item):not(:first-child)::before {
  content: ""; position: absolute; top: calc(-1 * var(--border-width)); inset-inline: var(--setting-items-padding-x);
  border-top: var(--setting-items-divider-width) solid var(--setting-items-divider-color);
}
/* Eigene Zeilen im Block stehen schon eingerückt: ihr seitlicher Abstand entfällt, auch in einer Hülle. */
.setting-group .okit-setting-body:not(.setting-item) > * { --setting-items-padding-x: 0px; }
/* Eine Überschrift (setHeading) rückt Obsidian mit eigenem seitlichem Innenabstand ein, nicht über die Variable oben: ohne diese Regel stünde sie doppelt eingerückt (gemessen 318 statt 302 px, llm-endpoint-manager). */
.setting-group .okit-setting-body:not(.setting-item) .setting-item.setting-item-heading { padding-inline: 0; }
/* Anderer Inhalt bekommt oben und unten den Zeilenabstand; steht vorn oder hinten eine eigene Zeile, bringt sie ihn mit. */
.setting-group .okit-setting-body:not(.setting-item) > :first-child:not(.setting-item) { margin-top: var(--setting-items-padding-y); }
.setting-group .okit-setting-body:not(.setting-item) > :last-child:not(.setting-item) { margin-bottom: var(--setting-items-padding-y); }
.setting-group .okit-setting-body:not(.setting-item) > :first-child:not(.setting-item) > .setting-item:first-child { padding-top: 0; }
.setting-group .okit-setting-body:not(.setting-item) > :first-child:not(.setting-item) > .setting-item:first-child::before { content: none; }
.setting-group .okit-setting-body:not(.setting-item) > :last-child:not(.setting-item) > .setting-item:last-child { padding-bottom: 0; }
/* Eine geschlossene Klapp-Sektion (collapsibleSection) am Ende des Wirts: unter ihrer Überschrift steht nichts, die Linie trennte nur Leerraum ab. */
.setting-group .okit-setting-body:not(.setting-item) > .okit-collapsible.is-collapsed:last-child > .okit-collapsible-header { border-bottom: 0; }
/* Kit: SETTINGS_OVERVIEW_CSS */
.okit-overview-warning .okit-status { font-size: var(--font-ui-medium); color: var(--text-normal); }
.okit-overview-jump { cursor: var(--cursor-link); }
.okit-overview-jump:focus-visible { box-shadow: 0 0 0 2px var(--background-modifier-border-focus); border-radius: var(--radius-s); }
.okit-overview-jump .setting-item-control { flex: 0 0 auto; gap: var(--size-4-2); }
.okit-overview-value { color: var(--text-muted); font-size: var(--font-ui-small); max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.okit-overview-chevron { display: flex; color: var(--text-muted); }
.okit-overview-jump .okit-status-label { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; white-space: nowrap; }
.setting-item.okit-overview-jump { align-items: center; }
.is-phone .modal .setting-item.okit-overview-jump { flex-direction: row; align-items: center; }
.is-phone .modal .setting-item.okit-overview-jump .setting-item-info { flex: 1 1 0; min-width: 0; }
.is-phone .modal .setting-item.okit-overview-jump .setting-item-control { width: auto; justify-content: flex-end; }
/* Kit: SKETCH_MODAL_CSS */
.modal.okit-sketch-modal { width: 96vw; max-width: 96vw; height: 92vh; max-height: 92vh; padding: 0; display: flex; flex-direction: column; overflow: hidden; }
.is-mobile .modal.okit-sketch-modal { width: 100%; max-width: 100%; height: 100%; max-height: 100%; border-radius: 0; }
.is-phone .modal.okit-sketch-modal { padding: 0 var(--safe-area-inset-right, 0px) var(--safe-area-inset-bottom, 0px) var(--safe-area-inset-left, 0px); }
.is-phone .modal.okit-sketch-modal .okit-sketch-toolbar { padding-top: calc(var(--safe-area-inset-top, 0px) + var(--size-4-1)); }
.is-phone .modal.okit-sketch-modal .modal-header-button, .is-phone .modal.okit-sketch-modal .modal-close-button { top: calc(var(--safe-area-inset-top, 0px) + var(--size-4-1)); inset-inline-end: max(var(--page-side-padding, var(--size-4-4)), var(--safe-area-inset-right, 0px), var(--safe-area-inset-left, 0px)); }
.okit-sketch-modal .modal-header, .okit-sketch-modal .modal-title { display: none; }
.okit-sketch-modal .modal-content.okit-sketch-content { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; padding: 0; margin: 0; overflow: hidden; }
.okit-sketch-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--size-4-1); padding: var(--size-4-1) calc(var(--size-4-12) + var(--size-4-3)) var(--size-4-1) var(--size-4-2); background: var(--background-primary); border-bottom: 1px solid var(--background-modifier-border); }
.okit-sketch-toolbar button.okit-sketch-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--size-4-1); min-width: calc(var(--size-4-10) + var(--size-4-1)); min-height: calc(var(--size-4-10) + var(--size-4-1)); padding: 0 var(--size-4-3); }
.is-mobile .okit-sketch-toolbar button.okit-sketch-btn { min-width: calc(var(--size-4-10) + var(--size-4-1)); min-height: calc(var(--size-4-10) + var(--size-4-1)); }
.okit-sketch-toolbar button.okit-sketch-btn.is-active { background: var(--interactive-accent); color: var(--text-on-accent); }
.okit-sketch-toolbar button.okit-sketch-btn:focus-visible { outline: 2px solid var(--text-normal); outline-offset: 2px; }
.okit-sketch-toolbar button.okit-sketch-btn.is-color::before { content: ""; width: var(--size-4-4); height: var(--size-4-4); border-radius: 50%; background: var(--okit-sketch-swatch, currentcolor); border: 2px solid var(--background-primary); box-shadow: 0 0 0 1px var(--text-muted); }
.okit-sketch-toolbar button.okit-sketch-btn.is-width::before { content: ""; width: var(--size-4-4); height: var(--okit-sketch-line, 4px); border-radius: var(--radius-s); background: currentcolor; }
.okit-sketch-toolbar button.okit-sketch-btn[disabled] { opacity: 0.4; }
.okit-sketch-toolbar button.okit-sketch-btn .okit-sketch-btn-icon { display: none; align-items: center; justify-content: center; }
.okit-sketch-toolbar:not(.is-compact) button.okit-sketch-btn.okit-sketch-compact-only { display: none; }
.okit-sketch-toolbar.is-compact button.okit-sketch-btn.okit-sketch-wide-only { display: none; }
.okit-sketch-toolbar.is-compact { gap: var(--size-4-1); padding-inline-start: var(--size-4-1); }
.okit-sketch-toolbar.is-compact button.okit-sketch-btn { padding: 0 var(--size-4-2); }
.okit-sketch-toolbar.is-compact button.okit-sketch-btn.is-icon { padding: 0; }
.okit-sketch-toolbar.is-compact button.okit-sketch-btn.is-icon .okit-sketch-btn-icon { display: inline-flex; }
.okit-sketch-toolbar.is-compact button.okit-sketch-btn.is-icon .okit-sketch-btn-label { display: none; }
.okit-sketch-state { flex: 1 1 0; min-width: var(--size-4-12); color: var(--text-muted); font-size: var(--font-ui-smaller); line-height: var(--line-height-tight); text-align: end; }
/* Kit: SKETCH_SURFACE_CSS */
.okit-sketch { position: relative; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; min-width: 0; }
.okit-sketch-stage { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden; touch-action: none; user-select: none; background: var(--background-secondary); }
.okit-sketch-canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; touch-action: none; }
.okit-sketch-live { pointer-events: none; }
.okit-sketch-frame {
  position: absolute; box-sizing: border-box; pointer-events: none;
  left: var(--okit-sketch-frame-left, 0); top: var(--okit-sketch-frame-top, 0); width: var(--okit-sketch-frame-width, 100%); height: var(--okit-sketch-frame-height, 100%);
  border: 1px solid var(--interactive-accent);
  box-shadow: 0 0 0 9999px var(--okit-sketch-scrim, rgba(0, 0, 0, 0.45));
}
.okit-sketch-stage:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -2px; }
.okit-sketch-status { position: absolute; left: var(--size-4-2); right: var(--size-4-2); bottom: var(--size-4-2); padding: var(--size-4-2) var(--size-4-3); border-radius: var(--radius-m); background: var(--background-primary); border: 1px solid var(--background-modifier-border); color: var(--text-normal); font-size: var(--font-ui-small); pointer-events: none; }
.okit-sketch-status.is-full { border-color: var(--text-error); color: var(--text-error); }
.okit-sketch-hidden { display: none; }
/* Kit: STATUS_INDICATOR_CSS */
.okit-status { display: flex; gap: var(--size-2-2); align-items: center; font-size: var(--font-ui-small); color: var(--text-muted); }
.okit-status-icon { display: inline-flex; align-items: center; }
.okit-status-icon svg { width: 14px; height: 14px; }
.okit-status.is-ok .okit-status-icon { color: var(--text-success); }
.okit-status.is-error .okit-status-icon { color: var(--text-error); }
.okit-status.is-warning .okit-status-icon { color: var(--text-warning); }
.okit-status.is-checking .okit-status-icon svg { animation: okit-status-spin 1.2s linear infinite; }
@keyframes okit-status-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .okit-status.is-checking .okit-status-icon svg { animation: none; } }
/* Kit: MODAL_TITLE_CSS (src/obsidian/confirm.ts). */
body:not(.is-phone) .okit-titled-modal .modal-title { padding-inline-end: var(--size-4-8); }
body.is-phone .okit-titled-modal .modal-title { padding-inline: var(--size-4-16); white-space: normal; text-overflow: clip; overflow-wrap: anywhere; }
`;

// vendored from obsidian-kit@0.172.0, src/apps/drawpad/index.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** DrawPad als App im Kit (Welle 45, Etappe 4): Stift-Einstellungen, Ablage von Skizzen als SVG-Datei, Befehle, Knopf an der Einbettung und die Plugin-API v1 (`requestSketch`, Vertrag `drawpad-provider`).
 *  Die Zeichenfläche und das Fenster sind Kit-Bausteine (`buildSketchSurface`, `openSketch`); DrawPad ist ihr erster Wirt. Das Plugin im Repo trägt nur Manifest, `main.ts` (Klasse `extends Plugin`, ruft `mountDrawpad`),
 *  `styles.css` (Kopie von `DRAWPAD_CSS`) und Doku. Kein Export über das Haupt-Barrel; vendort wird `src/apps/drawpad/` nach `src/vendor/kit-app/drawpad/`.
 *
 *  **Was `main.ts` tun muss:** `async onload() { await mountDrawpad(this); }`, sonst nichts: `mountDrawpad` setzt `plugin.api`, registriert Befehle, Menüs, Seitenleisten-Symbol, Einbettungs-Knopf und Einstellungs-Tab. */
import type { Plugin } from "obsidian";
import { initPluginLanguage } from "../../kit-obsidian/plugin-language";
import { DRAWPAD_STRINGS } from "./strings";
import { DrawpadApp } from "./obsidian/app";
import { watchExternalSettings } from "../../kit-obsidian/external-settings";

export { DRAWPAD_STRINGS, DRAWPAD_STRINGS_EN, DRAWPAD_STRINGS_DE } from "./strings";
export { DrawpadApp } from "./obsidian/app";
export type { DrawPadSettings } from "./core/settings";

/** Registriert Texte, Einstellungen, API, Befehle, Menüs, Einbettungs-Knopf und Einstellungs-Tab. Aufrufort: `onload`. */
export async function mountDrawpad(plugin: Plugin): Promise<DrawpadApp> {
  // Die Sprache vor jedem sichtbaren Text: Obsidian liest Befehlsnamen nur beim Registrieren.
  initPluginLanguage({ strings: DRAWPAD_STRINGS });
  const app = new DrawpadApp(plugin);
  // Vor dem ersten loadData: Sync vom anderen Gerät neu einlesen (Kit `external-settings`).
  const external = watchExternalSettings(plugin, () => app.settings, (data) => app.reloadSettings(data));
  await external.start(() => app.load());
  return app;
}

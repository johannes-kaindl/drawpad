/**
 * Aufnahmen für die Store-Bilder und den Clip: dunkles Standard-Theme, ohne Seitenleisten, am Desktop und in der Mobil-Emulation. Die README-Bilder
 * bleiben bei `shots.ts`. Vertrag: `docs/images/README.md` § Store listing. Gemeinsame Schritte (dunkel, Fenstermaß, Herkunft, Bild samt JSON,
 * Sequenz): `tools/obsidian-cdp/` im Dach.
 *
 * ```bash
 * npm run build && npm run shots -- --setup
 * # Zweitinstanz mit eigenem Profil und Port, Lock holen, Arbeitsbaum committet (Dach: tools/obsidian-cdp/messlauf.sh mit RUNNER=listing)
 * npm run listing -- --port <port>                        # alle Motive
 * npm run listing -- --port <port> [--only zeichnen,nachher]
 * ```
 *
 * Die Skizzen entstehen im Lauf: das Plugin legt sie an, gezeichnet wird mit echten Mausereignissen aus `docs/images/fixture/listing/strokes.json`
 * (`listing-strokes.ts`). Maus, kein Stift, kein Druck. Der Wegwerf-Vault steht am Ende wieder auf dem Stand von `shots.ts --setup`, auch nach
 * einem Fehler. Ohne `--only` läuft alles, das Riskanteste zuerst, mobil zuletzt.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, env, exit } from "node:process";

import { type Cdp, attachTo, bereiteInstanzVor, closeExtraLeaves, installiereAbbruch, mitAufraeumen, pollUntil, requireVisible } from "../../../tools/obsidian-cdp/cdp.js";
import { mobilAus, mobilEin } from "../../../tools/obsidian-cdp/chat-layout.js";
import { bereichSetzen, dunkelBereit, herkunftAus, nimmMotiv, sequenzSchrift, type Herkunft, type Motiv } from "../../../tools/obsidian-cdp/listing.js";
import type { Schritt } from "../../../tools/obsidian-cdp/sequenz.js";
import { aufnehmen, ergebnisSchreiben } from "../../../tools/obsidian-cdp/sequenz-aufnahme.js";
import { setWindowSize, type Rect } from "../../../tools/obsidian-cdp/shot.js";
import { buildVault, requireEigenerBuild, stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";
import { fitViewToRect } from "../src/vendor/kit/sketch-view.js";
import { readSketchSvg } from "../src/vendor/kit/sketch-svg.js";
import { strokesBounds, type SketchStroke } from "../src/vendor/kit/stroke.js";
import { rahmenVon, zuege, type Farbe, type Rahmen, type Strich, type Vorlage, type Zug } from "./listing-strokes.js";
import { oeffneNotiz, svgDateien, warteAufFenster, warteBisZu, zeichne, type Box } from "./sketch-input.js";

const REPO_NAME = "drawpad";
const PLUGIN_ID = "drawpad";
const OUT_DIR = "out/listing";
const FIXTURE = "docs/images/fixture/listing";
const NOTIZ = "Robin's birthday";
/** iPhone Pro Max, wie bei den Schwester-Plugins. */
const TELEFON: Rect = { x: 0, y: 0, width: 440, height: 956 };
/** Clip: schmal und hoch (kompakte Leiste). Höchstens 438 × 408, sonst fällt 12-px-Schrift im Clip unter 26 px. */
const SEQUENZ = { name: "zeichnen", breite: 370, hoehe: 408, dichte: 3 };
/** Bildtakt des Clips in Sekunden, Beginn des Zeichnens, Klick auf „Done“, Bild der fertigen Notiz, Länge. */
const CLIP = { takt: 0.09, zeichnen: 1.7, klick: 8.1, notiz: 8.8, dauer: 12 };
/** Bildschirmpunkte je Rasterpunkt der Vorlage: Kacheln am Telefon kleiner, damit die Skizze in den flachen Kasten passt. */
const MASS = { gross: 3.2, telefonKachel: 1.9 };
const HEX: Record<Farbe, string> = { Black: "#1d1d1f", Blue: "#1a56c4", Red: "#c4281a" };

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const q = (wert: unknown): string => JSON.stringify(wert);
const PLUGIN_AN = `app.plugins.enabledPlugins.has(${q(PLUGIN_ID)}) && !!app.plugins.plugins[${q(PLUGIN_ID)}]?.api`;
const MODAL = ".okit-sketch-modal";
const KNOPF = (label: string): string => `[...document.querySelectorAll(".okit-sketch-toolbar button")].find((b) => b.getAttribute("aria-label") === ${q(label)} && b.getBoundingClientRect().width > 0)`;
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

/** Der Treiber erkennt den Zustand nicht (anderes DOM, andere Version): der Lauf bricht ab. */
class ZustandUnbekannt extends Error {}

/** Eine Logzeile je Schritt, mit Uhrzeit; der letzte steht in der Fehlermeldung des Motivs. */
let letzterSchritt = "";
function spur(text: string): void {
  letzterSchritt = text;
  console.log(`    · ${new Date().toISOString().slice(11, 23)} ${text}`);
}

async function diagnose(cdp: Cdp): Promise<string> {
  const ordner = env["LISTING_DIAGNOSE"] ?? join(cwd(), OUT_DIR);
  mkdirSync(ordner, { recursive: true });
  const pfad = join(ordner, "zustand-unbekannt.html");
  writeFileSync(pfad, await cdp.evaluate<string>("return document.body.outerHTML;").catch((e: unknown) => String(e)));
  return pfad;
}

async function warte<T>(cdp: Cdp, ausdruck: string, was: string, ms = 12_000): Promise<T> {
  const wert = await pollUntil<T>(cdp, `const w = await (async () => (${ausdruck}))(); return w ? w : null;`, ms, 150);
  if (wert === null) throw new ZustandUnbekannt(`${was} (HTML: ${await diagnose(cdp)})`);
  return wert;
}

const vorlage = (): Vorlage => JSON.parse(readFileSync(join(cwd(), FIXTURE, "strokes.json"), "utf-8")) as Vorlage;
const notizText = (): string => readFileSync(join(cwd(), FIXTURE, "notes", `${NOTIZ}.md`), "utf-8");

// ---------------------------------------------------------------------------
// Eingaben
// ---------------------------------------------------------------------------

async function maus(cdp: Cdp, type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number, gedrueckt: boolean): Promise<void> {
  const knopf = gedrueckt || type !== "mouseMoved" ? "left" : "none";
  await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: knopf, buttons: gedrueckt ? 1 : 0, ...(type === "mouseMoved" ? {} : { clickCount: 1 }) });
}

const zeigerWeg = (cdp: Cdp): Promise<void> => maus(cdp, "mouseMoved", 1, 1, false);

/** Echter Klick auf die Mitte des Elements, das `finde` liefert. */
async function klickAuf(cdp: Cdp, finde: string, was: string): Promise<{ x: number; y: number }> {
  // Am Telefon fährt ein Menü von unten herein: geklickt wird erst, wenn die Stelle steht und im Fenster liegt.
  const p = await warte<{ x: number; y: number }>(cdp, `(async () => {
    const e = ${finde}; if (!e) return null;
    const a = e.getBoundingClientRect();
    await new Promise((r) => setTimeout(r, 80));
    const b = e.getBoundingClientRect();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    return b.height > 1 && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight ? { x, y } : null;
  })()`, `${was} fehlt oder steht nicht still`);
  spur(`Klick: ${was} bei ${Math.round(p.x)},${Math.round(p.y)}`);
  await maus(cdp, "mouseMoved", p.x, p.y, false);
  await maus(cdp, "mousePressed", p.x, p.y, true);
  await sleep(120);
  await maus(cdp, "mouseReleased", p.x, p.y, false);
  return p;
}

/** Farbe über die Leiste wählen: breit ein Knopf je Farbe, kompakt ein Knopf mit Menü (dafür steht `nativeMenus` aus). */
async function farbe(cdp: Cdp, name: Farbe): Promise<void> {
  const kompakt = await cdp.evaluate<boolean>(`return !!document.querySelector(".okit-sketch-toolbar.is-compact");`);
  if (!kompakt) {
    await klickAuf(cdp, KNOPF(name), `Farbe ${name}`);
    await warte(cdp, `${KNOPF(name)}?.getAttribute("aria-pressed") === "true"`, `Farbe ${name} ist nicht gewählt`);
    return;
  }
  const jetzt = `[...document.querySelectorAll(".okit-sketch-toolbar button.is-menu")].find((b) => b.getAttribute("aria-label")?.startsWith("Colour:"))`;
  if (await cdp.evaluate<boolean>(`return ${jetzt}?.getAttribute("aria-label") === ${q(`Colour: ${name}`)};`)) return;
  await klickAuf(cdp, jetzt, "Farbknopf");
  await klickAuf(cdp, `[...document.querySelectorAll(".menu .menu-item")].find((e) => e.querySelector(".menu-item-title")?.textContent === ${q(name)})`, `Menüeintrag ${name}`);
  await warte(cdp, `!document.querySelector(".menu") && ${jetzt}?.getAttribute("aria-label") === ${q(`Colour: ${name}`)}`, `Farbe ${name} ist nicht gewählt`);
}

/** Lage der Vorlage auf der Zeichenfläche: Rasterpunkt (x, y) liegt bei (ox + x·k, oy + y·k) ab der linken oberen Ecke der Fläche. */
interface Lage { k: number; ox: number; oy: number }

function mitte(buehne: Box, r: Rahmen, k: number): Lage {
  const breite = (r.x1 - r.x0) * k, hoehe = (r.y1 - r.y0) * k;
  if (breite + 16 > buehne.width || hoehe + 16 > buehne.height) throw new Error(`die Skizze (${Math.round(breite)} × ${Math.round(hoehe)}) passt nicht auf die Fläche ${Math.round(buehne.width)} × ${Math.round(buehne.height)}`);
  return { k, ox: (buehne.width - breite) / 2 - r.x0 * k, oy: (buehne.height - hoehe) / 2 - r.y0 * k };
}

const aufSchirm = (buehne: Box, l: Lage, p: { x: number; y: number }): { x: number; y: number } => ({ x: Math.round(buehne.x + l.ox + p.x * l.k), y: Math.round(buehne.y + l.oy + p.y * l.k) });

/** Schreibt mit, welche Ereignisse auf der Fläche einen Strich beenden können; `strichEnden` liest die Liste und leert sie. */
async function strichProtokoll(cdp: Cdp): Promise<void> {
  await cdp.evaluate(`
    if (window.__strichLog) { window.__strichLog.length = 0; return true; }
    const log = window.__strichLog = [];
    for (const typ of ["pointerdown", "pointerup", "pointercancel", "lostpointercapture", "blur", "resize"])
      window.addEventListener(typ, (e) => { log.push(typ + (e.pointerId === undefined ? "" : " #" + e.pointerId + " " + Math.round(e.clientX) + "," + Math.round(e.clientY) + " Knöpfe " + e.buttons) + " @" + Math.round(performance.now())); }, true);
    return true;
  `);
}
const strichEnden = (cdp: Cdp): Promise<string[]> => cdp.evaluate<string[]>("return (window.__strichLog ?? []).splice(0);");

/** Wie viele Punkte der Spur auf der fertigen Ebene fehlen: im Umkreis von 6 CSS-Pixeln muss die Strichfarbe stehen. */
async function fehlendePunkte(cdp: Cdp, punkte: readonly { x: number; y: number }[], hex: string): Promise<number> {
  return cdp.evaluate<number>(`
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const c = document.querySelector(".okit-sketch-modal .okit-sketch-done");
    const ctx = c.getContext("2d");
    const k = c.width / c.clientWidth;
    const ziel = [1, 3, 5].map((i) => parseInt(${q(hex)}.slice(i, i + 2), 16));
    const r = Math.round(6 * k);
    return ${JSON.stringify(punkte)}.filter((p) => {
      const d = ctx.getImageData(Math.round(p.x * k) - r, Math.round(p.y * k) - r, 2 * r + 1, 2 * r + 1).data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && ziel.every((z, j) => Math.abs(z - d[i + j]) < 12)) return false;
      return true;
    }).length;
  `);
}

/** Die Züge ohne Takt zeichnen (Standbilder), mit Farbwechsel über die Leiste. Ein Strich, der nicht ganz auf der Fläche steht, wird zurückgenommen und neu gezogen. */
async function male(cdp: Cdp, buehne: Box, l: Lage, z: readonly Zug[]): Promise<void> {
  await strichProtokoll(cdp);
  for (const zug of z) {
    await farbe(cdp, zug.farbe);
    const punkte = zug.punkte.map((p) => ({ x: l.ox + p.x * l.k, y: l.oy + p.y * l.k }));
    for (let versuch = 1; ; versuch++) {
      spur(`Strich ${zug.name}`);
      await strichEnden(cdp);
      await zeichne(cdp, buehne, punkte.map((p) => [p.x / buehne.width, p.y / buehne.height] as const), 4);
      await sleep(60);
      const fehlt = await fehlendePunkte(cdp, punkte, HEX[zug.farbe]);
      if (fehlt === 0) break;
      spur(`Strich ${zug.name}: ${fehlt} von ${punkte.length} Punkten fehlen; Ereignisse: ${(await strichEnden(cdp)).join(" | ")}`);
      if (versuch === 3) throw new Error(`der Strich ${zug.name} steht auch beim dritten Mal nicht ganz auf der Fläche`);
      await klickAuf(cdp, KNOPF("Undo"), "Undo");
      await sleep(200);
    }
  }
  await zeigerWeg(cdp);
}

async function striche(cdp: Cdp, zahl: number): Promise<void> {
  await warte(cdp, `document.querySelector(${q(`${MODAL} [aria-label^="Drawing area"]`)})?.getAttribute("aria-label") === ${q(`Drawing area, ${zahl} ${zahl === 1 ? "stroke" : "strokes"}`)}`, `die Fläche hat nicht ${zahl} Striche`);
}

// ---------------------------------------------------------------------------
// Vault und Fenster
// ---------------------------------------------------------------------------

async function dialogeZu(cdp: Cdp): Promise<void> {
  await cdp.evaluate(`
    document.querySelector(".menu")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    for (let i = 0; i < 4; i++) {
      const zu = [...document.querySelectorAll(".modal-container .modal-close-button, .modal-container .modal-header-button")];
      if (zu.length === 0) break;
      zu.at(-1).click();
      await new Promise((r) => setTimeout(r, 500));
    }
    for (const m of document.querySelectorAll(".modal-container, .menu, .notice")) m.remove();
    return true;
  `);
}

/** Keine Skizze, die Notiz im Ausgangsstand. */
async function frisch(cdp: Cdp): Promise<void> {
  spur("Vault: Skizzen weg, Notiz neu");
  await zeigerWeg(cdp);
  await dialogeZu(cdp);
  await cdp.evaluate(`
    for (const l of app.workspace.getLeavesOfType("markdown")) await l.setViewState({ type: "empty" });
    for (const f of app.vault.getFiles().filter((x) => x.extension === "svg")) await app.vault.delete(f, true);
    const pfad = ${q(`${NOTIZ}.md`)};
    const n = app.vault.getAbstractFileByPath(pfad);
    if (n) await app.vault.modify(n, ${q(notizText())}); else await app.vault.create(pfad, ${q(notizText())});
    return true;
  `);
  await warte(cdp, `app.vault.getFiles().every((f) => f.extension !== "svg") && !!app.vault.getAbstractFileByPath(${q(`${NOTIZ}.md`)})`, "der Ausgangszustand steht nicht");
}

async function fenster(cdp: Cdp, breite: number, hoehe: number): Promise<Rect> {
  await cdp.evaluate(`window.require("electron").remote.getCurrentWindow().setMinimumSize(200, 200); return true;`);
  await cdp.send("Emulation.clearDeviceMetricsOverride");
  await setWindowSize(cdp, breite, hoehe);
  await sleep(600);
  const messen = (): Promise<{ w: number; h: number }> => cdp.evaluate("return { w: window.innerWidth, h: window.innerHeight };");
  let ist = await messen();
  if (ist.h < hoehe - 2) {
    // macOS macht kein Fenster höher als der freie Bildschirm; die Fläche gibt dann die Emulation vor, ohne Mobil-Modus und mit der Dichte des Bildschirms.
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: breite, height: hoehe, deviceScaleFactor: 0, mobile: false });
    await sleep(500);
    ist = await messen();
    spur(`Fenster ${breite} × ${hoehe} emuliert, der Bildschirm ist niedriger`);
  }
  if (Math.abs(ist.w - breite) > 2 || Math.abs(ist.h - hoehe) > 2) throw new Error(`Fenster ${ist.w} × ${ist.h} statt ${breite} × ${hoehe}`);
  return { x: 0, y: 0, width: ist.w, height: ist.h };
}

async function buehneDa(cdp: Cdp): Promise<Box> {
  if (!(await warteAufFenster(cdp))) throw new ZustandUnbekannt(`das Skizzen-Fenster öffnet sich nicht (HTML: ${await diagnose(cdp)})`);
  await sleep(700);
  const box = await warteAufFenster(cdp);
  if (!box) throw new ZustandUnbekannt(`die Zeichenfläche ist weg (HTML: ${await diagnose(cdp)})`);
  return box;
}

/** Notiz im Editor offen, Befehl „New sketch“. */
async function neueSkizze(cdp: Cdp): Promise<Box> {
  spur("Befehl New sketch");
  if (!(await oeffneNotiz(cdp, NOTIZ, "source"))) throw new ZustandUnbekannt("die Notiz fehlt");
  await closeExtraLeaves(cdp);
  await cdp.evaluate(`app.commands.executeCommandById(${q(`${PLUGIN_ID}:new-sketch`)}); return true;`);
  return buehneDa(cdp);
}

async function fertig(cdp: Cdp): Promise<void> {
  await klickAuf(cdp, KNOPF("Done"), "Done");
  if (!(await warteBisZu(cdp))) throw new ZustandUnbekannt(`das Skizzen-Fenster schließt nicht (HTML: ${await diagnose(cdp)})`);
}

async function verwerfen(cdp: Cdp): Promise<void> {
  await klickAuf(cdp, KNOPF("Discard"), "Discard");
  await klickAuf(cdp, `[...document.querySelectorAll(".modal-container .modal-button-container button")].find((b) => b.textContent.trim() === "Discard")`, "Verwerfen bestätigen");
  if (!(await warteBisZu(cdp))) throw new ZustandUnbekannt(`das Skizzen-Fenster schließt nicht (HTML: ${await diagnose(cdp)})`);
}

/** Genau eine Skizze mit diesen Strichen und Farben, in der Notiz eingebettet. Liefert ihre Striche. */
async function gespeichert(cdp: Cdp, soll: readonly Strich[]): Promise<SketchStroke[]> {
  const farben = soll.map((s) => HEX[s.farbe]).join(",");
  const ende = Date.now() + 8000;
  for (;;) {
    const dateien = await svgDateien(cdp);
    if (dateien.length === 1) {
      const text = await cdp.evaluate<string>(`return app.vault.read(app.vault.getAbstractFileByPath(${q(dateien[0])}));`);
      const notiz = await cdp.evaluate<string>(`return app.vault.read(app.vault.getAbstractFileByPath(${q(`${NOTIZ}.md`)}));`);
      const lesen = readSketchSvg(text);
      // Der Link kann die Leerzeichen des Dateinamens als %20 schreiben (Einstellung „Use [[Wikilinks]]“ aus).
      const name = (dateien[0] as string).split("/").pop() as string;
      const verlinkt = notiz.includes("![") && (notiz.includes(name) || notiz.includes(encodeURI(name)));
      if (lesen.ok && lesen.document.strokes.map((s) => s.color).join(",") === farben && verlinkt) return lesen.document.strokes;
    }
    if (Date.now() > ende) throw new Error(`gespeichert ist nicht eine Skizze mit ${soll.length} Strichen samt Link (${dateien.length} SVG-Dateien)`);
    await sleep(300);
  }
}

/** Die Notiz zeigt das Bild ganz und nirgends den Linktext; liefert das Bildrechteck. */
async function bildInNotiz(cdp: Cdp, box: Rect): Promise<Rect> {
  const bild = await warte<Rect>(cdp, `(() => { const i = [...document.querySelectorAll(".workspace-leaf.mod-active .internal-embed img")].find((e) => e.getBoundingClientRect().width > 1); if (!i || !i.complete || !i.naturalWidth) return null; const r = i.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`, "das Bild in der Notiz lädt nicht");
  await warte(cdp, `[...document.querySelectorAll(".workspace-leaf.mod-active .okit-drawpad-embed-btn")].some((b) => b.getBoundingClientRect().width > 0)`, "der Stift-Knopf an der Einbettung fehlt");
  if (bild.x < box.x - 1 || bild.y < box.y - 1 || bild.x + bild.width > box.x + box.width + 1 || bild.y + bild.height > box.y + box.height + 1) throw new Error("das Bild steht nicht ganz im Ausschnitt");
  const roh = await cdp.evaluate<boolean>(`return document.querySelector(".workspace-leaf.mod-active .view-content").innerText.includes("![[");`);
  if (roh) throw new Error("die Notiz zeigt den Linktext statt nur des Bildes");
  return bild;
}

// ---------------------------------------------------------------------------
// Standbilder
// ---------------------------------------------------------------------------

/** Ausschnitt fester Größe um die Mitte der Skizze; muss ganz auf der Fläche liegen. */
function ausschnitt(buehne: Box, l: Lage, r: Rahmen, breite: number, hoehe: number): Rect {
  const cx = buehne.x + l.ox + ((r.x0 + r.x1) / 2) * l.k;
  const cy = buehne.y + l.oy + ((r.y0 + r.y1) / 2) * l.k;
  const box = { x: Math.round(cx - breite / 2), y: Math.round(cy - hoehe / 2), width: breite, height: hoehe };
  if (box.x < buehne.x - 1 || box.y < buehne.y - 1 || box.x + breite > buehne.x + buehne.width + 1 || box.y + hoehe > buehne.y + buehne.height + 1) throw new Error(`der Ausschnitt ${breite} × ${hoehe} läuft über die Fläche hinaus`);
  if ((r.x1 - r.x0) * l.k + 8 > breite || (r.y1 - r.y0) * l.k + 8 > hoehe) throw new Error(`die Skizze passt nicht in den Ausschnitt ${breite} × ${hoehe}`);
  return box;
}

/** Die Torte (oder ihr erster Stand) zeichnen, „Done“, Stand der Datei prüfen. Die Lage richtet sich immer nach der ganzen Torte. */
async function tortenSkizze(cdp: Cdp, liste: readonly Strich[]): Promise<{ lage: Lage; striche: SketchStroke[] }> {
  const buehne = await neueSkizze(cdp);
  const lage = mitte(buehne, rahmenVon(zuege(vorlage().skizzen.torte)), MASS.gross);
  await male(cdp, buehne, lage, zuege(liste));
  await striche(cdp, liste.length);
  await fertig(cdp);
  return { lage, striche: await gespeichert(cdp, liste) };
}

/**
 * Vorher und nachher ist dieselbe Datei im Zeichenfenster: erst ohne Kerzen gespeichert, dann über den Stift-Knopf der Einbettung wieder geöffnet.
 * Die Fläche passt beim Öffnen die Ansicht auf die vorhandenen Striche ein (`fitViewToRect`, Rand 24, höchstens 1:1); aus derselben Rechnung folgt,
 * wo die Kerzen hingehören. Eine neue Skizze beginnt mit der Ansicht (24, 24).
 */
async function weiterzeichnen(cdp: Cdp, stand: "vorher" | "nachher", mobil: boolean): Promise<Rect> {
  if (!mobil) await fenster(cdp, 660, 600);
  const alle = vorlage().skizzen.torte;
  const erst = alle.filter((s) => !s.spaeter);
  const kerzen = alle.filter((s) => s.spaeter);
  const neu = await tortenSkizze(cdp, erst);
  if (!(await oeffneNotiz(cdp, NOTIZ, "preview"))) throw new ZustandUnbekannt("die Notiz fehlt");
  await klickAuf(cdp, `[...document.querySelectorAll(".workspace-leaf.mod-active .okit-drawpad-embed-btn")].find((b) => b.getBoundingClientRect().width > 0)`, "Stift-Knopf an der Einbettung");
  const buehne = await buehneDa(cdp);
  await striche(cdp, erst.length);
  const grenzen = strokesBounds(neu.striche);
  if (!grenzen) throw new Error("die gespeicherte Skizze hat keine Ausdehnung");
  const sicht = fitViewToRect(grenzen, { width: buehne.width, height: buehne.height }, { padding: 24, maxScale: 1 });
  if (Math.abs(sicht.scale - 1) > 0.001) throw new Error(`die Ansicht ist skaliert (${sicht.scale}), die Fläche ist zu klein`);
  const lage: Lage = { k: neu.lage.k, ox: neu.lage.ox - 24 + sicht.x, oy: neu.lage.oy - 24 + sicht.y };
  if (stand === "nachher") {
    await male(cdp, buehne, lage, zuege(kerzen, 0, erst.length));
    await striche(cdp, alle.length);
  }
  await zeigerWeg(cdp);
  await sleep(500);
  const r = rahmenVon(zuege(alle));
  return mobil ? ausschnitt(buehne, lage, r, 380, 220) : ausschnitt(buehne, lage, r, 340, 230);
}

/** Die fertige Torte in der Notiz (Lesesicht). */
async function ergebnis(cdp: Cdp, mobil: boolean): Promise<Rect> {
  if (!mobil) await fenster(cdp, 660, 600);
  await tortenSkizze(cdp, vorlage().skizzen.torte);
  if (!(await oeffneNotiz(cdp, NOTIZ, "preview"))) throw new ZustandUnbekannt("die Notiz fehlt");
  await cdp.evaluate(`document.activeElement?.blur?.(); return true;`);
  const box = mobil ? TELEFON : await bereichSetzen(cdp, 400, 460);
  await zeigerWeg(cdp);
  await sleep(600);
  await bildInNotiz(cdp, box);
  return box;
}

/** Das Zeichenfenster mit der Torte; am Desktop die breite Leiste, am Telefon die kompakte. */
async function zeichenfenster(cdp: Cdp, mobil: boolean): Promise<Rect> {
  const box = mobil ? TELEFON : await fenster(cdp, 660, 820);
  const liste = vorlage().skizzen.torte;
  const buehne = await neueSkizze(cdp);
  await male(cdp, buehne, mitte(buehne, rahmenVon(zuege(liste)), MASS.gross), zuege(liste));
  await striche(cdp, liste.length);
  await farbe(cdp, "Black");
  await zeigerWeg(cdp);
  await sleep(600);
  const lage = await cdp.evaluate<{ kompakt: boolean; oben: number[]; knoepfe: unknown[] }>(`
    const leiste = document.querySelector(".okit-sketch-toolbar");
    const da = [...leiste.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width > 0);
    const oben = da.filter((b) => ["Black", "Blue", "Red"].includes(b.getAttribute("aria-label"))).map((b) => Math.round(b.getBoundingClientRect().top));
    const knoepfe = da.map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute("aria-label"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; });
    return { kompakt: leiste.classList.contains("is-compact"), oben, knoepfe };
  `);
  if (lage.kompakt !== mobil) throw new Error(`die Leiste ist ${lage.kompakt ? "kompakt" : "breit"}`);
  if (!mobil && (lage.oben.length !== 3 || new Set(lage.oben).size !== 1)) throw new Error("die drei Farbknöpfe stehen nicht nebeneinander");
  // Die Maße der Knöpfe stehen im Log: daraus kommen die Ausschnitte in `stueck.json`.
  spur(`Knöpfe (CSS-Pixel): ${q(lage.knoepfe)}`);
  return box;
}

/** Eine Skizze auf der Fläche als Kachel; danach wird sie verworfen. */
async function kachel(cdp: Cdp, name: "torte" | "tisch" | "weg", mobil: boolean): Promise<Rect> {
  if (!mobil) await fenster(cdp, 660, 600);
  const liste = vorlage().skizzen[name];
  const z = zuege(liste);
  const buehne = await neueSkizze(cdp);
  const lage = mitte(buehne, rahmenVon(z), mobil ? MASS.telefonKachel : MASS.gross);
  await male(cdp, buehne, lage, z);
  await striche(cdp, liste.length);
  await sleep(500);
  return mobil ? ausschnitt(buehne, lage, rahmenVon(z), Math.floor(buehne.width), 145) : ausschnitt(buehne, lage, rahmenVon(z), 320, 270);
}

interface Standmotiv { name: string; hauptstelle: string; run: (cdp: Cdp, mobil: boolean) => Promise<Rect>; verwerfen?: boolean }
const LEISTE = ".okit-sketch-toolbar button.okit-sketch-btn:not(.is-icon)";
/** Riskantestes zuerst: das Weiterzeichnen hängt an der Ansicht beim Öffnen. */
const STAND: Standmotiv[] = [
  { name: "nachher", hauptstelle: LEISTE, run: (c, m) => weiterzeichnen(c, "nachher", m) },
  { name: "vorher", hauptstelle: LEISTE, run: (c, m) => weiterzeichnen(c, "vorher", m) },
  { name: "ergebnis", hauptstelle: ".workspace-leaf.mod-active .markdown-preview-view p", run: ergebnis },
  { name: "fenster", hauptstelle: LEISTE, run: zeichenfenster },
  { name: "kachel-torte", hauptstelle: LEISTE, run: (c, m) => kachel(c, "torte", m), verwerfen: true },
  { name: "kachel-tisch", hauptstelle: LEISTE, run: (c, m) => kachel(c, "tisch", m), verwerfen: true },
  { name: "kachel-weg", hauptstelle: LEISTE, run: (c, m) => kachel(c, "weg", m), verwerfen: true },
];

// ---------------------------------------------------------------------------
// Sequenz: die Torte wächst Strich für Strich, „Done“, sie steht in der Notiz
// ---------------------------------------------------------------------------

/** Kopfzeile des Tabs (Einstellung „Show tab title bar“); sie wiederholt nur den Titel der Notiz und nimmt dem niedrigen Clip-Fenster 40 px. */
async function kopfzeile(cdp: Cdp, an: boolean): Promise<void> {
  await cdp.evaluate(`app.vault.setConfig("showViewHeader", ${an}); app.updateViewHeaderDisplay(); await new Promise((r) => setTimeout(r, 300)); return true;`);
  if ((await cdp.evaluate<boolean>(`return document.body.classList.contains("show-view-header");`)) !== an) throw new Error(`die Kopfzeile des Tabs ist nicht ${an ? "an" : "aus"}`);
}

async function sequenz(cdp: Cdp, herkunft: Herkunft): Promise<string> {
  await kopfzeile(cdp, false);
  try {
    return await zeichnen(cdp, herkunft);
  } finally {
    await kopfzeile(cdp, true);
  }
}

async function zeichnen(cdp: Cdp, herkunft: Herkunft): Promise<string> {
  const box = await fenster(cdp, SEQUENZ.breite, SEQUENZ.hoehe);
  const liste = vorlage().skizzen.torte;
  const z = zuege(liste);
  const r = rahmenVon(z);
  const buehne = await neueSkizze(cdp);
  const k = Math.min(MASS.gross, (buehne.width - 30) / (r.x1 - r.x0), (buehne.height - 30) / (r.y1 - r.y0));
  if (k < 2.4) throw new Error(`die Fläche ${Math.round(buehne.width)} × ${Math.round(buehne.height)} ist für den Clip zu klein`);
  const lage = mitte(buehne, r, k);
  await zeigerWeg(cdp);
  await sleep(500);
  const done = await warte<Rect>(cdp, `(() => { const b = ${KNOPF("Done")}; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`, "der Knopf Done fehlt");

  // Alle Zeigerereignisse des Zeichnens mit ihrer Clip-Zeit.
  type Ereignis = { t: number; typ: "mouseMoved" | "mousePressed" | "mouseReleased"; x: number; y: number; unten: boolean; farbe: Farbe; zug: number };
  const ereignisse: Ereignis[] = z.flatMap((zug, i) => {
    const p = zug.punkte.map((punkt) => ({ t: punkt.t / 1000, ...aufSchirm(buehne, lage, punkt) }));
    const erst = p[0] as (typeof p)[number];
    const letzt = p[p.length - 1] as (typeof p)[number];
    const e = (typ: Ereignis["typ"], wo: (typeof p)[number], unten: boolean): Ereignis => ({ t: wo.t, typ, x: wo.x, y: wo.y, unten, farbe: zug.farbe, zug: i });
    return [e("mouseMoved", erst, false), e("mousePressed", erst, true), ...p.slice(1).map((wo) => e("mouseMoved", wo, true)), e("mouseReleased", letzt, false)];
  });
  const bilder = Math.ceil((ereignisse[ereignisse.length - 1] as Ereignis).t / CLIP.takt) + 1;
  if (CLIP.zeichnen + (bilder - 1) * CLIP.takt > 6.6) throw new Error(`das Zeichnen reicht über den ersten Schritt hinaus (${bilder} Bilder)`);

  let naechstes = 0;
  let jetzt: Farbe = "Black";
  const zeiger: { t: number; x: number; y: number }[] = [];
  /** Je Bild der Strich, der beim Aufnehmen noch läuft (sonst -1): daran wird die Live-Ebene geprüft. */
  const offen: number[] = [-1];
  const anteil = (p: { x: number; y: number }): { x: number; y: number } => ({ x: Number(((p.x - box.x) / box.width).toFixed(4)), y: Number(((p.y - box.y) / box.height).toFixed(4)) });
  const zeit = (t: number): number => Number(t.toFixed(3));
  const schritte: Schritt[] = [];
  for (let n = 1; n <= bilder; n++) {
    schritte.push({
      key: `zug-${n}`, kind: "key", target: "stage", halt: 0, aktion: async () => {
        let ort: Ereignis | undefined;
        while (naechstes < ereignisse.length && (ereignisse[naechstes] as Ereignis).t <= n * CLIP.takt) {
          const e = ereignisse[naechstes++] as Ereignis;
          if (e.farbe !== jetzt) { await farbe(cdp, e.farbe); jetzt = e.farbe; }
          await maus(cdp, e.typ, e.x, e.y, e.unten);
          ort = e;
        }
        await cdp.evaluate(`await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return true;`);
        const vorher = ereignisse[naechstes - 1];
        offen.push(vorher?.unten ? vorher.zug : -1);
        if (ort) zeiger.push({ t: zeit(CLIP.zeichnen + (n - 1) * CLIP.takt), ...anteil(ort) });
      },
    });
  }
  let knopfMitte = { x: 0, y: 0 };
  schritte.push({
    key: "Done", kind: "key", target: "done", halt: 0, aktion: async () => {
      knopfMitte = await klickAuf(cdp, KNOPF("Done"), "Done");
      if (!(await warteBisZu(cdp))) throw new ZustandUnbekannt(`das Skizzen-Fenster schließt nicht (HTML: ${await diagnose(cdp)})`);
      await gespeichert(cdp, liste);
      // Nach „Done“ steht der Cursor auf der Zeile des neuen Links, und die Live-Vorschau zeigt dort den Linktext. Er geht auf die erste Zeile, wie nach einem Klick dorthin.
      await cdp.evaluate(`app.workspace.activeEditor.editor.setCursor({ line: 0, ch: 0 }); document.activeElement?.blur?.(); return true;`);
      await zeigerWeg(cdp);
      await sleep(900);
      await bildInNotiz(cdp, box);
    },
  });

  const dpr = await cdp.evaluate<number>("return window.devicePixelRatio;");
  const ziel = join(OUT_DIR, SEQUENZ.name);
  const herk: Record<string, unknown> = { ...herkunft, license: "AGPL-3.0-or-later", theme: "Standard dunkel (Obsidian)", inhalt: "Skizze aus docs/images/fixture/listing/strokes.json, mit der Maus gezeichnet" };
  spur(`Sequenz: ${bilder} Bilder beim Zeichnen`);
  const aufnahme = await aufnehmen(cdp, SEQUENZ.name, schritte, { outDir: ziel, modus: "schritt", clip: box, scale: SEQUENZ.dichte / dpr, anschlag: 0, vorhalt: 0.2, herkunft: herk });

  // Läuft ein Strich über zwei Bilder, muss sich das Bild dabei ändern, sonst fehlt die Live-Ebene in der Aufnahme.
  let live = 0;
  for (let i = 1; i < offen.length; i++) {
    if (offen[i] === -1 || offen[i] !== offen[i - 1]) continue;
    live++;
    if ((aufnahme.daten[i] as Buffer).equals(aufnahme.daten[i - 1] as Buffer)) throw new Error(`Bild ${i} gleicht Bild ${i - 1}, obwohl ein Strich läuft: die Live-Ebene ist nicht im Bild`);
  }
  if (live < 10) throw new Error(`nur ${live} Bilder mitten in einem Strich`);
  const schrift = await sequenzSchrift(cdp, ".workspace-leaf.mod-active .cm-line", aufnahme.pixel_je_css);
  const meldung = ergebnisSchreiben(ziel, { ...aufnahme, ...schrift });

  const px = aufnahme.pixel_je_css as number;
  const rechteck = (b: Rect): number[] => [b.x, b.y, b.width, b.height].map((v) => Math.round(v * px));
  const knopf = anteil(knopfMitte);
  const clip = {
    dauer: CLIP.dauer,
    marken: [
      { bild: 0, t: 0 },
      ...Array.from({ length: bilder }, (_, i) => ({ bild: i + 1, t: zeit(CLIP.zeichnen + i * CLIP.takt) })),
      { bild: bilder + 1, t: CLIP.notiz },
    ],
    zeiger: [...zeiger, { t: 7.9, ...knopf }, { t: CLIP.klick, ...knopf }],
    klicks: [{ ...knopf, t: CLIP.klick }],
    schritte: [
      { text: "Just *draw it*", stelle: rechteck(buehne), ab: 0.6, bis: 6.6 },
      { text: "Click *Done*", stelle: rechteck(done), ab: 6.9, bis: 8.7 },
    ],
  };
  writeFileSync(join(ziel, "clip.json"), `${JSON.stringify(clip, null, 2)}\n`);
  return meldung;
}

// ---------------------------------------------------------------------------
// Lauf
// ---------------------------------------------------------------------------

const ALLE = [SEQUENZ.name, ...STAND.map((v) => v.name), ...STAND.map((v) => `${v.name}-mobil`)];
const VORHER_KEYS = ["theme", "cssTheme", "nativeMenus", "showRibbon", "showInlineTitle", "livePreview", "readableLineLength"];

async function main(): Promise<void> {
  if (argv.includes("--list")) {
    console.log(`clip: ${SEQUENZ.name}\ndesktop: ${STAND.map((v) => v.name).join(",")}\nmobil: ${STAND.map((v) => `${v.name}-mobil`).join(",")}`);
    return;
  }
  const port = Number(flag("--port"));
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 9222) throw new Error("--port <1024-65535> ist Pflicht (Port der eigenen Zweitinstanz, nie 9222).");
  const nur = flag("--only")?.split(",");
  const unbekannt = (nur ?? []).filter((n) => !ALLE.includes(n));
  if (unbekannt.length > 0) throw new Error(`Unbekanntes Motiv ${unbekannt.join(", ")}; bekannt: ${ALLE.join(", ")}`);
  const dran = nur ? ALLE.filter((n) => nur.includes(n)) : ALLE;
  const vault = stagingVaultDir(REPO_NAME);
  if (!existsSync(join(vault, ".obsidian"))) throw new Error(`${vault} fehlt: erst npm run shots -- --setup`);
  requireEigenerBuild(join(vault, ".obsidian", "plugins", PLUGIN_ID, "main.js"), join(cwd(), "main.js"));

  const haenge = async (): Promise<Cdp> => {
    const c = await attachTo("workspace", port, REPO_NAME);
    if (!c) throw new Error(`Kein Obsidian-Fenster mit dem Vault "${REPO_NAME}" auf Port ${port}.`);
    await requireVisible(c);
    console.log(`Instanz: ${(await bereiteInstanzVor(c, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: "en" })).hinweis}`);
    return c;
  };

  installiereAbbruch();
  let cdp = await haenge();
  let mobil = false;
  let fehler = 0;
  const herkunft = await herkunftAus(cdp, cwd(), PLUGIN_ID);
  const vorher = await cdp.evaluate<Record<string, unknown>>(`return Object.fromEntries(${q(VORHER_KEYS)}.map((k) => [k, app.vault.getConfig(k) ?? null]));`);
  /** Zustand der Instanz für alle Motive; nach jedem Neuladen erneut. „Low-latency drawing“ ist aus, damit der laufende Strich sicher im Bild ist. */
  const bereit = async (): Promise<void> => {
    await cdp.evaluate(`
      app.vault.setConfig("showRibbon", false);
      app.vault.setConfig("showInlineTitle", true);
      app.vault.setConfig("livePreview", true);
      app.vault.setConfig("readableLineLength", true);
      app.vault.setConfig("nativeMenus", false);
      app.saveLocalStorage("drawpad-pressure", null);
      await app.vault.adapter.write(${q(`.obsidian/plugins/${PLUGIN_ID}/data.json`)}, JSON.stringify({ desynchronized: false }));
      await app.plugins.disablePlugin(${q(PLUGIN_ID)});
      await app.plugins.enablePlugin(${q(PLUGIN_ID)});
      return true;
    `);
    await warte(cdp, PLUGIN_AN, "das Plugin drawpad ist nicht geladen");
    await dunkelBereit(cdp, { zoom: 1 });
  };

  await mitAufraeumen(async () => {
    await bereit();
    for (const name of dran) {
      try {
        console.log(`  … ${name}`);
        const istMobil = name.endsWith("-mobil");
        if (istMobil && !mobil) {
          mobil = true;
          cdp = await mobilEin(cdp, haenge, { dichte: 4, breite: TELEFON.width, hoehe: TELEFON.height });
          await bereit();
        }
        await frisch(cdp);
        if (name === SEQUENZ.name) {
          console.log(`  ✓ ${await sequenz(cdp, herkunft)}`);
          continue;
        }
        const v = STAND.find((x) => x.name === name.replace(/-mobil$/, "")) as Standmotiv;
        const motiv: Motiv<Cdp> = {
          name, mobil: istMobil, hauptstelle: istMobil && v.hauptstelle === LEISTE ? ".okit-sketch-toolbar button.is-menu" : v.hauptstelle,
          async run(c) {
            const box = await v.run(c, istMobil);
            spur("Bild aufnehmen");
            return box;
          },
        };
        console.log(`  ✓ ${await nimmMotiv(cdp, motiv, { outDir: OUT_DIR, dichte: istMobil || v.name === "fenster" ? 4 : 3, herkunft })}`);
        if (v.verwerfen) await verwerfen(cdp);
      } catch (e) {
        fehler++;
        console.log(`  ✗ ${name}: ${(e as Error).message}\n    letzter Schritt: ${letzterSchritt}`);
        if (e instanceof ZustandUnbekannt) throw e;
      }
    }
  }, async () => {
    try {
      spur("Aufräumen");
      if (mobil) { await mobilAus(cdp); cdp = await haenge(); }
      await dialogeZu(cdp);
      await cdp.evaluate(`
        for (const l of app.workspace.getLeavesOfType("markdown")) await l.setViewState({ type: "empty" });
        await app.plugins.disablePlugin(${q(PLUGIN_ID)});
        for (const [k, w] of Object.entries(${q(vorher)})) app.vault.setConfig(k, w === null ? undefined : w);
        app.updateTheme();
        app.saveLocalStorage("drawpad-pressure", null);
        window.require("electron").webFrame.setZoomFactor(1);
        document.getElementById("listing-ohne-rand")?.remove();
        return true;
      `);
      buildVault({ repoRoot: cwd(), vaultDir: vault, fixtureDir: join(cwd(), "fixtures/vault"), pluginId: PLUGIN_ID });
      await cdp.evaluate(`await app.plugins.enablePlugin(${q(PLUGIN_ID)}); return true;`);
      spur("Vault steht wieder auf dem Stand von --setup");
    } catch (e) {
      fehler++;
      console.log(`  ✗ Vault steht nicht wieder wie vorher: ${(e as Error).message}`);
    }
    cdp.close();
  }, "Vault zurückstellen");
  if (fehler > 0) throw new Error(`${fehler} Motiv(e) offen`);
  console.log("\nJetzt die Bilder ANSEHEN.");
}

main().then(() => exit(0), (e: Error) => { console.error(e.message); exit(1); });

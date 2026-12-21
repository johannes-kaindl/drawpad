/**
 * Gemeinsame Handgriffe für GUI-Smoke und Aufnahmen: im Skizzen-Fenster mit ECHTEN Zeigerereignissen (`Input.dispatchMouseEvent`) zeichnen,
 * Notiz öffnen, Fenster abwarten. Reine Hilfen, kein Prüfpunkt.
 */
import type { Cdp } from "../../../tools/obsidian-cdp/cdp.js";
import { pollUntil } from "../../../tools/obsidian-cdp/cdp.js";

/** Punkte relativ zur Zeichenfläche (0 bis 1). */
export type Spur = ReadonlyArray<readonly [number, number]>;

export const STAGE = ".okit-sketch-modal .okit-sketch-stage";

export interface Box { x: number; y: number; width: number; height: number }

const warte = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Wartet, bis das Skizzen-Fenster mit sichtbarer Fläche offen ist; liefert deren Box oder `null`. */
export async function warteAufFenster(cdp: Cdp, fristMs = 10_000): Promise<Box | null> {
  return pollUntil<Box>(cdp, `
    const el = document.querySelector(${JSON.stringify(STAGE)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return null;
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  `, fristMs, 200);
}

/** Wartet, bis kein Skizzen-Fenster mehr offen ist. */
export async function warteBisZu(cdp: Cdp, fristMs = 10_000): Promise<boolean> {
  const weg = await pollUntil<boolean>(cdp, `return document.querySelector(".okit-sketch-modal") === null;`, fristMs, 200);
  return weg === true;
}

/** Zieht einen Strich mit der Maus über die Fläche (`box` in Fensterkoordinaten). */
export async function zeichne(cdp: Cdp, box: Box, spur: Spur, schrittMs = 8): Promise<void> {
  const p = spur.map(([u, v]) => ({ x: Math.round(box.x + u * box.width), y: Math.round(box.y + v * box.height) }));
  const first = p[0];
  const last = p[p.length - 1];
  if (!first || !last) return;
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: first.x, y: first.y, button: "none", buttons: 0 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: first.x, y: first.y, button: "left", buttons: 1, clickCount: 1 });
  for (const q of p.slice(1)) {
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: q.x, y: q.y, button: "left", buttons: 1 });
    await warte(schrittMs);
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: last.x, y: last.y, button: "left", buttons: 0, clickCount: 1 });
}

/** Zieht einen Strich als Stift: Zeigerereignisse mit `pointerType: "pen"`, der Druck steigt von 0,05 auf `spitze` und fällt wieder. Grenze: von CDP erzeugt, kein echtes Gerät. */
export async function zeichneStift(cdp: Cdp, box: Box, spur: Spur, spitze = 0.6, schrittMs = 8): Promise<void> {
  const p = spur.map(([u, v]) => ({ x: Math.round(box.x + u * box.width), y: Math.round(box.y + v * box.height) }));
  const first = p[0];
  const last = p[p.length - 1];
  if (!first || !last) return;
  const druck = (i: number): number => 0.05 + (spitze - 0.05) * Math.sin((Math.PI * i) / Math.max(1, p.length - 1));
  const stift = { pointerType: "pen" as const };
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: first.x, y: first.y, button: "left", buttons: 1, clickCount: 1, force: druck(0), ...stift });
  for (const [i, q] of p.entries()) {
    if (i === 0) continue;
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: q.x, y: q.y, button: "left", buttons: 1, force: druck(i), ...stift });
    await warte(schrittMs);
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: last.x, y: last.y, button: "left", buttons: 0, clickCount: 1, force: 0, ...stift });
}

/** Zieht mit einem Finger (`Input.dispatchTouchEvent`, im Renderer Zeigerereignisse mit `pointerType: "touch"`). Grenze wie beim Stift: kein echtes Gerät, keine Handballen-Erkennung. */
export async function wischeFinger(cdp: Cdp, box: Box, spur: Spur, schrittMs = 8): Promise<void> {
  const p = spur.map(([u, v]) => ({ x: Math.round(box.x + u * box.width), y: Math.round(box.y + v * box.height) }));
  const first = p[0];
  if (!first) return;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: first.x, y: first.y, id: 1 }] });
  for (const q of p.slice(1)) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: q.x, y: q.y, id: 1 }] });
    await warte(schrittMs);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await warte(150);
}

/** Ein weicher Bogen durch die Stützpunkte (Catmull-Rom), damit die Spur wie Handschrift aussieht und nicht wie ein Linienzug. */
export function bogen(stuetz: Spur, je = 10, zittern = 0): Spur {
  const out: Array<[number, number]> = [];
  const n = stuetz.length;
  const at = (i: number): readonly [number, number] => stuetz[Math.max(0, Math.min(n - 1, i))] as readonly [number, number];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < je; k++) {
      const t = k / je, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const j = zittern === 0 ? 0 : Math.sin((i * je + k) * 1.7) * zittern;
      out.push([f(p0[0], p1[0], p2[0], p3[0]) + j, f(p0[1], p1[1], p2[1], p3[1]) - j]);
    }
  }
  const last = at(n - 1);
  out.push([last[0], last[1]]);
  return out;
}

/** Öffnet die Notiz (Pfad aus dem Basisnamen) im Quelltext-Modus und setzt den Cursor ans Ende. Liefert den Pfad oder `null`. */
export async function oeffneNotiz(cdp: Cdp, basename: string, modus: "source" | "preview"): Promise<string | null> {
  return cdp.evaluate<string | null>(`
    const f = app.vault.getMarkdownFiles().find((x) => x.basename === ${JSON.stringify(basename)});
    if (!f) return null;
    let leaf = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
    if (!leaf || !leaf.parent) leaf = app.workspace.getLeaf(true);
    await leaf.openFile(f, { state: { mode: ${JSON.stringify(modus)} } });
    app.workspace.setActiveLeaf(leaf, { focus: true });
    await new Promise((r) => setTimeout(r, 700));
    const ed = app.workspace.activeEditor && app.workspace.activeEditor.editor;
    if (${JSON.stringify(modus)} === "source" && ed) { ed.setCursor({ line: ed.lastLine(), ch: ed.getLine(ed.lastLine()).length }); ed.focus(); }
    return f.path;
  `);
}

/** Alle SVG-Dateien des Vaults (Pfade, sortiert). */
export async function svgDateien(cdp: Cdp): Promise<string[]> {
  return cdp.evaluate<string[]>(`return app.vault.getFiles().filter((f) => f.extension === "svg").map((f) => f.path).sort();`);
}

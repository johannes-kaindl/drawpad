/**
 * Die drei Skizzen für die Store-Aufnahmen (`docs/images/fixture/listing/strokes.json`, Raster 100 × 70) als Punktfolgen mit Zeiten.
 * Rein: kein Obsidian, kein CDP. Jeder Strich besteht aus Teilen (Ecke = Teilgrenze), jedes Teil glättet `bogen()` aus `sketch-input.ts`.
 * Darauf kommen ein ruhiges, festes Zittern quer zur Linie und ein langsamerer Anlauf und Auslauf je Teil. Ohne Zufall, jeder Lauf gleich.
 */
import { bogen, type Spur } from "./sketch-input.js";

export type Farbe = "Black" | "Blue" | "Red";
export interface Strich { name: string; farbe: Farbe; ms: number; spaeter?: boolean; teile: Array<Array<[number, number]>> }
export interface Vorlage { raster: [number, number]; skizzen: Record<"torte" | "tisch" | "weg", Strich[]> }

export interface Punkt { x: number; y: number; t: number }
export interface Zug { name: string; farbe: Farbe; punkte: Punkt[] }
export interface Rahmen { x0: number; y0: number; x1: number; y1: number }

/** Abstand zweier Zeigerereignisse in ms. */
export const TAKT_MS = 16;
/** Pause zwischen zwei Strichen in ms. */
export const PAUSE_MS = 150;

const laenge = (p: Spur): number[] => {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push((s[i - 1] as number) + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  return s;
};

/** Punkt bei Weglänge `w`. */
function bei(p: Spur, s: number[], w: number): [number, number] {
  let i = 1;
  while (i < s.length - 1 && (s[i] as number) < w) i++;
  const a = p[i - 1] as readonly [number, number], b = p[i] as readonly [number, number];
  const d = (s[i] as number) - (s[i - 1] as number);
  const t = d > 0 ? Math.min(1, Math.max(0, (w - (s[i - 1] as number)) / d)) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Anlauf und Auslauf: zwischen gleichmäßig und weich. */
const tempo = (t: number): number => 0.4 * t + 0.6 * t * t * (3 - 2 * t);

/** Die Züge einer Skizze in Rasterkoordinaten; `t` zählt ab dem ersten Aufsetzen, Pausen eingerechnet. `nummer` hält die Phase des Zitterns je Strich fest. */
export function zuege(striche: readonly Strich[], beginn = 0, nummer = 0): Zug[] {
  let t = beginn;
  return striche.map((strich, n) => {
    const teile = strich.teile.map((teil) => {
      const p = bogen(teil, 24);
      const s = laenge(p);
      return { p, s, l: s[s.length - 1] as number };
    });
    const gesamt = teile.reduce((a, b) => a + b.l, 0);
    const phase = (n + nummer) * 2.39996;
    const punkte: Punkt[] = [];
    let weg = 0;
    teile.forEach((teil, i) => {
      const dauer = (strich.ms * teil.l) / gesamt;
      const schritte = Math.max(3, Math.round(dauer / TAKT_MS));
      for (let k = i === 0 ? 0 : 1; k <= schritte; k++) {
        const w = tempo(k / schritte) * teil.l;
        const [x, y] = bei(teil.p, teil.s, w);
        const [ax, ay] = bei(teil.p, teil.s, Math.max(0, w - 0.4));
        const [bx, by] = bei(teil.p, teil.s, Math.min(teil.l, w + 0.4));
        const r = Math.hypot(bx - ax, by - ay) || 1;
        const q = weg + w;
        const z = 0.32 * Math.sin((2 * Math.PI * q) / 27 + phase) + 0.14 * Math.sin((2 * Math.PI * q) / 11 + 2 * phase);
        punkte.push({ x: x - ((by - ay) / r) * z, y: y + ((bx - ax) / r) * z, t: t + (k / schritte) * dauer });
      }
      weg += teil.l;
      t += dauer;
    });
    t += PAUSE_MS;
    return { name: strich.name, farbe: strich.farbe, punkte };
  });
}

/** Umschließendes Rechteck der Züge in Rasterkoordinaten. */
export function rahmenVon(z: readonly Zug[]): Rahmen {
  const alle = z.flatMap((s) => s.punkte);
  return { x0: Math.min(...alle.map((p) => p.x)), y0: Math.min(...alle.map((p) => p.y)), x1: Math.max(...alle.map((p) => p.x)), y1: Math.max(...alle.map((p) => p.y)) };
}

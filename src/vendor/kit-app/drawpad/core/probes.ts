// vendored from obsidian-kit@0.147.0, src/apps/drawpad/core/probes.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Druckproben (Messung, Spec § 5 und Etappe 5): je Strich die Druckreihe, die Zeigerart, die Zahl der Coalesced-Ereignisse je Ereignis und die Dauer; KEINE Koordinaten (keine Handschrift in Messdaten).
 *  Die Datei liegt im Plugin-Ordner und heißt `druckproben-<Gerät>-<Datum>.json`; sie wird je Tag und Gerät fortgeschrieben. Rein: Form der Datei und Name; das Schreiben tut die Hülle. */

export const PROBE_FORMAT = "drawpad-probes/1";

export interface ProbeSample {
  pointerType: string;
  rawPressure: number[];
  coalescedPerEvent: number[];
  durationMs: number;
}

export interface ProbeFile {
  format: typeof PROBE_FORMAT;
  device: string;
  strokes: ProbeSample[];
}

const pad = (n: number): string => String(n).padStart(2, "0");

/** `druckproben-ipad-2026-12-10.json`; das Gerät wird zu einem Dateinamen-sicheren Wort (Kleinbuchstaben, Ziffern, Bindestrich). */
export function probeFileName(device: string, now: Date): string {
  const word = device.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "geraet";
  return `druckproben-${word}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Nimmt nur an, was die Form einer Probe hat; Koordinaten oder andere Felder fallen weg. */
export function cleanSample(x: unknown): ProbeSample | null {
  if (x === null || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (typeof o.pointerType !== "string" || !finite(o.durationMs) || !Array.isArray(o.rawPressure) || !Array.isArray(o.coalescedPerEvent)) return null;
  return { pointerType: o.pointerType, rawPressure: o.rawPressure.filter(finite), coalescedPerEvent: o.coalescedPerEvent.filter(finite), durationMs: o.durationMs };
}

/** Liest eine vorhandene Datei (Text); ist sie unlesbar oder fremd, beginnt eine neue (die alte wird nie überschrieben, ohne dass der Aufrufer sie vorher gelesen hat). */
export function parseProbeFile(text: string | null, device: string): ProbeFile {
  const empty: ProbeFile = { format: PROBE_FORMAT, device, strokes: [] };
  if (text === null) return empty;
  try {
    const o: unknown = JSON.parse(text);
    if (o === null || typeof o !== "object" || (o as { format?: unknown }).format !== PROBE_FORMAT) return empty;
    const strokes = (o as { strokes?: unknown }).strokes;
    return { format: PROBE_FORMAT, device, strokes: Array.isArray(strokes) ? strokes.flatMap((s) => { const c = cleanSample(s); return c === null ? [] : [c]; }) : [] };
  } catch {
    return empty;
  }
}

export function serializeProbeFile(file: ProbeFile): string {
  return `${JSON.stringify(file)}\n`;
}

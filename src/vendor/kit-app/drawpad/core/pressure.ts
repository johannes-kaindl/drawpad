// vendored from obsidian-kit@0.164.3, src/apps/drawpad/core/pressure.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Erkennt ein Gerät, dessen Stift nur EINEN Druckwert meldet (gemessen am iPad JK: 0,240 in jedem Punkt, nur der erste Punkt eines Strichs kann 0 sein). Dann bleibt die Linie gleich breit, und die
 *  Einstellungen sagen es. Rein und ohne Koordinaten: gemerkt werden der eine Wert und wie viele Stift-Striche in Folge ihn lieferten; ein Strich mit veränderlichem Druck setzt zurück
 *  (ein anderer Stift hebt den Hinweis also von selbst wieder auf). */

export interface PressureSeen {
  /** Der eine Druckwert der letzten Striche (auf drei Stellen), sonst `null`. */
  value: number | null;
  /** Stift-Striche in Folge mit genau diesem Wert. */
  strokes: number;
}

export const NO_PRESSURE_SEEN: Readonly<PressureSeen> = Object.freeze({ value: null, strokes: 0 });

/** Ab so vielen Strichen mit demselben einen Wert gilt der Druck als fest. */
export const CONSTANT_PRESSURE_STROKES = 5;
/** Kürzere Striche (Punkte, Tupfer) sagen nichts über den Druckbereich. */
const MIN_POINTS = 5;

/** Nimmt einen fertigen Strich dazu. Nur Stift-Striche zählen (Maus und Finger haben ohnehin keinen echten Druck); Nullen zählen nicht (erster Punkt eines Strichs). */
export function observePressure(seen: PressureSeen, stroke: { pointerType: string; rawPressure: readonly number[] }): PressureSeen {
  if (stroke.pointerType !== "pen") return seen;
  const values = stroke.rawPressure.filter((p) => Number.isFinite(p) && p > 0).map((p) => Math.round(p * 1000) / 1000);
  const first = values[0];
  if (first === undefined || values.length < MIN_POINTS) return seen;
  if (values.some((v) => v !== first)) return seen.value === null ? seen : { ...NO_PRESSURE_SEEN };
  if (seen.value !== first) return { value: first, strokes: 1 };
  return seen.strokes >= CONSTANT_PRESSURE_STROKES ? seen : { value: first, strokes: seen.strokes + 1 };
}

/** Der feste Wert, wenn er als fest gilt, sonst `null`. */
export function constantPressure(seen: PressureSeen): number | null {
  return seen.strokes >= CONSTANT_PRESSURE_STROKES ? seen.value : null;
}

/** Liest den gerätelokal gespeicherten Stand; alles Unpassende ist „noch nichts gesehen“. */
export function parsePressureSeen(raw: unknown): PressureSeen {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const { value, strokes } = o;
  if (typeof value !== "number" || !(value > 0) || typeof strokes !== "number" || !Number.isInteger(strokes) || strokes < 1) return { ...NO_PRESSURE_SEEN };
  return { value, strokes: Math.min(strokes, CONSTANT_PRESSURE_STROKES) };
}

// vendored from obsidian-kit@0.164.3, src/apps/drawpad/core/settings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Einstellungen von DrawPad (Spec § 4.1 und § 5): die Startwerte des iPad-Laufs vom 2026-11-28 („die Starteinstellungen waren super“), Grenzen je Regler und die Prüfung beim Laden.
 *  Gespeichert wird nur, was über Sync geteilt werden darf. Die Finger-Einstellung und alles, was ein einzelnes Gerät betrifft (Stift gesehen, Druckobergrenze), liegen gerätelokal (`obsidian-kit` `sketch-device`):
 *  über Sync geteilte Werte machten das iPhone zum iPad (Spec § 4.3). */
import { check, isPlainObject, validateSettings } from "../../../kit/settings_schema";
import { canonVaultDir } from "../../../kit/vault-path";

export interface DrawPadSettings {
  /** Strichbreite beim Öffnen (Weltpunkte); die Leiste wählt danach unter Dünn, Mittel und Dick. */
  strokeWidth: number;
  /** Glättung des Umrisses, 0 bis 1. */
  smoothing: number;
  /** Wie stark der Druck die Breite ändert, 0 bis 1. */
  pressureInfluence: number;
  /** Exponent der Druckkurve (1 = linear). */
  pressureExponent: number;
  /** Mindestabstand zweier Punkte in Weltpunkten. */
  minDistance: number;
  /** Vorhergesagte Punkte zeigen (nie gespeichert). */
  predicted: boolean;
  /** Zusammengefasste Zwischenpunkte (`getCoalescedEvents`) nutzen. */
  coalesced: boolean;
  /** Die Live-Ebene ohne Browser-Synchronisation zeichnen (geringere Latenz; ein Nachbar warnt, dass es Tinte zerstören kann). */
  desynchronized: boolean;
  /** Papier unter den Strichen (aus: durchsichtig). Inhalt der Datei, keine UI-Farbe. */
  paper: boolean;
  /** Messung: je Strich Druckreihe und Zählwerte in eine Datei im Plugin-Ordner schreiben (keine Koordinaten). */
  recordPressure: boolean;
  /** Ordner für neue Skizzen (Vault-Pfad); leer: der Anhangordner, den Obsidian für die Notiz bestimmt. */
  folder: string;
}

export const DEFAULT_SETTINGS: Readonly<DrawPadSettings> = Object.freeze({
  strokeWidth: 4,
  smoothing: 0.5,
  pressureInfluence: 0.6,
  pressureExponent: 1,
  minDistance: 0.5,
  predicted: true,
  coalesced: true,
  desynchronized: true,
  paper: true,
  recordPressure: false,
  folder: "",
});

export type NumberKey = "strokeWidth" | "smoothing" | "pressureInfluence" | "pressureExponent" | "minDistance";
export type BooleanKey = Exclude<keyof DrawPadSettings, NumberKey | "folder">;

/** Grenzen und Schrittweite der Regler (Grenzen inklusive). */
export const NUMBER_LIMITS: Readonly<Record<NumberKey, { min: number; max: number; step: number }>> = Object.freeze({
  strokeWidth: { min: 1, max: 12, step: 1 },
  smoothing: { min: 0, max: 1, step: 0.05 },
  pressureInfluence: { min: 0, max: 1, step: 0.05 },
  pressureExponent: { min: 0.4, max: 2.5, step: 0.1 },
  minDistance: { min: 0, max: 4, step: 0.1 },
});
export const NUMBER_KEYS = Object.keys(NUMBER_LIMITS) as NumberKey[];

const inLimits = (key: NumberKey) => check<number>((x) => typeof x === "number" && Number.isFinite(x) && x >= NUMBER_LIMITS[key].min && x <= NUMBER_LIMITS[key].max);

/** Liest gespeicherte Einstellungen Feld für Feld; ein ungültiger Wert fällt einzeln auf die Vorgabe zurück (kein Klemmen: ein Wert außerhalb war nie gültig). */
export function loadSettings(raw: unknown): DrawPadSettings {
  const rules: Record<string, unknown> = {};
  for (const k of NUMBER_KEYS) rules[k] = inLimits(k);
  rules.folder = check<string>((x) => typeof x === "string");
  const loaded = validateSettings({ ...DEFAULT_SETTINGS }, isPlainObject(raw) ? raw : {}, rules as never);
  return { ...loaded, folder: canonVaultDir(loaded.folder) };
}

/** Setzt ein Feld, wenn der Wert zu ihm passt; sonst bleibt alles wie es war. */
export function withSetting(s: DrawPadSettings, key: keyof DrawPadSettings, value: unknown): DrawPadSettings {
  if ((NUMBER_KEYS as string[]).includes(key)) {
    const k = key as NumberKey;
    const { min, max } = NUMBER_LIMITS[k];
    return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? { ...s, [k]: value } : s;
  }
  if (key === "folder") return typeof value === "string" ? { ...s, folder: canonVaultDir(value.trim()) } : s;
  return typeof value === "boolean" ? { ...s, [key]: value } : s;
}

/** Die Startwerte; „Messung“ (`recordPressure`) und der Skizzen-Ordner bleiben, wie sie sind: sie sind keine Stift-Einstellungen, und ein Zurücksetzen soll keine laufende Messung beenden und keine Ablage verschieben. */
export function resetSettings(s: DrawPadSettings): DrawPadSettings {
  return { ...DEFAULT_SETTINGS, recordPressure: s.recordPressure, folder: s.folder };
}

/** Was die Fläche aus den Einstellungen bekommt (Typen der Kit-Fläche, hier als Form beschrieben, damit `core/` ohne `obsidian` bleibt). */
export function toSurfaceOptions(s: DrawPadSettings): {
  input: { coalesced: boolean; predicted: boolean; desynchronized: boolean; minDistance: number; pressureExponent: number };
  style: { width: number; smoothing: number; pressureInfluence: number };
  paper: undefined | null;
} {
  return {
    input: { coalesced: s.coalesced, predicted: s.predicted, desynchronized: s.desynchronized, minDistance: s.minDistance, pressureExponent: s.pressureExponent },
    style: { width: s.strokeWidth, smoothing: s.smoothing, pressureInfluence: s.pressureInfluence },
    paper: s.paper ? undefined : null,
  };
}

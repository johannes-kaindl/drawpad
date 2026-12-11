// vendored from obsidian-kit@0.147.1, src/apps/drawpad/obsidian/probe-writer.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Schreibt die Druckproben (Messung): je Strich eine Probe, die Datei im Plugin-Ordner `druckproben-<Gerät>-<Datum>.json` wird fortgeschrieben. Aufrufe laufen nacheinander (eine Kette), ein Fehler beim
 *  Schreiben wird gemeldet und bricht die Messung nicht ab. Keine Koordinaten (`core/probes`). */
import type { DataAdapter } from "obsidian";
import { cleanSample, parseProbeFile, probeFileName, serializeProbeFile, type ProbeFile } from "../core/probes";

export interface ProbeWriterOptions {
  adapter: Pick<DataAdapter, "exists" | "read" | "write" | "mkdir">;
  /** Ordner des Plugins (`manifest.dir`). */
  dir: string;
  device: string;
  now?: () => Date;
  onError?: (error: unknown) => void;
}

export class ProbeWriter {
  private chain: Promise<void> = Promise.resolve();
  private file: ProbeFile | null = null;
  private path: string | null = null;

  constructor(private readonly o: ProbeWriterOptions) {}

  /** Hängt eine Probe an; `sample` wird auf die Form der Probe zurückgeschnitten. Gibt die Kette zurück (der Test wartet darauf). */
  add(sample: unknown): Promise<void> {
    const clean = cleanSample(sample);
    if (clean === null) return this.chain;
    this.chain = this.chain.then(() => this.write(clean)).catch((e: unknown) => { try { this.o.onError?.(e); } catch { /* ein Protokoll darf die Messung nicht stören */ } });
    return this.chain;
  }

  private async write(sample: ReturnType<typeof cleanSample> & object): Promise<void> {
    const path = `${this.o.dir}/${probeFileName(this.o.device, (this.o.now ?? ((): Date => new Date()))())}`;
    if (this.file === null || this.path !== path) {
      const existing = (await this.o.adapter.exists(path)) ? await this.o.adapter.read(path) : null;
      this.file = parseProbeFile(existing, this.o.device);
      this.path = path;
    }
    this.file.strokes.push(sample);
    await this.o.adapter.write(path, serializeProbeFile(this.file));
  }
}

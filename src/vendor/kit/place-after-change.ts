// vendored from obsidian-kit@0.172.0, src/pure/place-after-change.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Herkunft: App `drawpad` (Welle 50): Der Link zur Skizze gehört an die Stelle, an der jemand das Zeichnen begonnen hat; bis er geschrieben wird, kann ein Abgleich oder ein zweites Fenster die Notiz ändern.
//
// Verwandt, aber eine andere Frage: `text-anchor` und `editor-span` (code-kit) finden einen zitierten TEXT wieder, `anchor-walk` läuft über Marken. Hier ist die Stelle ein Punkt ohne eigenen Text.
//
// Regel: lieber keine Antwort als eine geratene. Verglichen wird ohne BOM und mit `\r\n` als `\n` (`plainNoteText`), denn der Editor führt beides nicht, die Datei schon.
import { diffReplaceSpan } from "./replace-span";
import { plainNoteText } from "./note-edit";

const BOM = "\uFEFF";

/**
 * Wo in `now` die Stelle `offset` aus `before` liegt; `null`, wenn sie fehlt oder nicht eindeutig ist. Offsets zählen UTF-16-Einheiten im jeweils übergebenen Text, samt BOM und `\r`.
 * - Vor der geänderten Spanne bleibt die Stelle, dahinter wandert sie mit. Lässt sich eine eingefügte oder gelöschte Zeile verschieden lesen (die zweite von drei gleichen), zählt nur, was in jeder Lesart gilt.
 * - An der Schreibmarke Getipptes steht danach hinter ihr. Auch sonst bleibt die Stelle bei einer Änderung nur in ihrer Zeile, solange von der Zeile etwas übrig ist.
 * - In oder an geänderten Zeilen, und immer, wenn sich mehr als eine Stelle geändert haben kann, entscheiden ganze Zeilen: Die eigene steht in `before` und in `now` genau einmal und ist nicht leer. Sonst zählen
 *   die nächsten eindeutigen Zeilen darüber und darunter (oder Anfang und Ende der Notiz): Steht zwischen ihnen in `now` noch dasselbe, ist die Stelle dieselbe.
 */
export function placeAfterChange(before: string, offset: number, now: string): number | null {
  if (!Number.isInteger(offset) || offset < 0 || offset > before.length) return null;
  const place = placeInPlain(plainNoteText(before), plainOffset(before, offset), plainNoteText(now));
  return place === null ? null : rawOffset(now, place);
}

function placeInPlain(old: string, at: number, now: string): number | null {
  if (old === now) return at;
  const { from, to, insert } = diffReplaceSpan(old, now);
  const shift = insert.length - (to - from);
  const { start, end } = lineAt(old, at);
  const line = old.slice(start, end);
  const inLine = !insert.includes("\n") && !old.slice(from, to).includes("\n");
  // Reines Löschen oder Einfügen kann auch weiter vorn geschehen sein: so weit, wie sich die Spanne nach vorn schieben lässt.
  const pure = insert === "" || from === to;
  const early = pure ? from - commonTail(old.slice(0, from), insert === "" ? old.slice(0, to) : now.slice(0, from + insert.length)) : from;
  const removes = pure && to > from;
  // Deckt die Spanne in einer der Lesarten die ganze Zeile, ist sie ersetzt oder gelöscht.
  const first = Math.min(from, start);
  let moved: number | null = null;
  if (line !== "" && first >= early && first + to - from >= end) moved = null;
  else if (at < early || (at === early && removes) || (at <= from && inLine)) moved = at;
  else if (at > to || (at === to && (removes || inLine))) moved = at + shift;
  if (moved === null || inLine) return moved ?? byLines(old, at, now);
  // Beides, gelöscht und eingefügt, kann an verschiedenen Orten geschehen sein. Dann belegt derselbe Zeilentext an der verschobenen Stelle nichts: Eine gleiche Zeile kann dazugekommen sein.
  if (!pure) return byLines(old, at, now);
  const there = lineAt(now, moved);
  const found = now.slice(there.start, there.end);
  // Reicht die Änderung über Zeilen, gleicht das Ende einer gelöschten Zeile oft dem ihrer Nachbarin („Anfang a“, „Mitte a“): Dann zählt nur die ganze Zeile. Eine leere muss leer geblieben sein.
  if (line !== "" && found !== line) return moved;
  return found === line && !betterElsewhere(old, start, now, there.start) ? moved : byLines(old, at, now);
}

function commonTail(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

function lineAt(text: string, at: number): { start: number; end: number } {
  const end = text.indexOf("\n", at);
  return { start: at === 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1, end: end === -1 ? text.length : end };
}

/** Steht um eine andere, gleiche Zeile in `now` mehr vom alten Text als um die bei `there`? Dann waren es wohl zwei Änderungen, die zusammen wie eine aussehen. */
function betterElsewhere(old: string, start: number, now: string, there: number): boolean {
  // `null` steht für Anfang und Ende der Notiz.
  const a = [null, ...old.split("\n"), null], b = [null, ...now.split("\n"), null];
  const own = old.slice(0, start).split("\n").length, mine = now.slice(0, there).split("\n").length;
  const run = (row: number, step: 1 | -1): number => { let n = 1; while (a[own + n * step] !== undefined && a[own + n * step] === b[row + n * step]) n++; return n; };
  const around = (row: number): number => run(row, 1) + run(row, -1);
  const here = around(mine);
  return b.some((line, row) => line === a[own] && row !== mine && around(row) > here);
}

/** Über ganze Zeilen: die eigene, wenn sie eindeutig ist, sonst über die nächsten eindeutigen darüber und darunter. */
function byLines(old: string, at: number, now: string): number | null {
  const { start } = lineAt(old, at);
  // `null` steht für Anfang und Ende der Notiz.
  const a = [null, ...old.split("\n"), null], b = [null, ...now.split("\n"), null];
  const own = old.slice(0, start).split("\n").length;
  const inOld = countLines(a), inNow = countLines(b);
  const unique = (line: string | null | undefined): line is string => typeof line === "string" && line.trim() !== "" && inOld.get(line) === 1 && inNow.get(line) === 1;
  const found = (row: number): number => b.slice(1, row).reduce<number>((sum, line) => sum + (line ?? "").length + 1, 0) + at - start;
  const line = a[own];
  if (unique(line)) return found(b.indexOf(line));
  let up = own - 1, down = own + 1;
  while (up > 0 && !unique(a[up])) up--;
  while (down < a.length - 1 && !unique(a[down])) down++;
  const from = up === 0 ? 0 : b.indexOf(a[up] ?? null);
  for (let row = up; row <= down; row++) if (from + row - up >= b.length || b[from + row - up] !== a[row]) return null;
  return found(from + own - up);
}

function countLines(lines: readonly (string | null)[]): Map<string | null, number> {
  const count = new Map<string | null, number>();
  for (const line of lines) count.set(line, (count.get(line) ?? 0) + 1);
  return count;
}

function plainOffset(raw: string, offset: number): number {
  const between = offset > 0 && raw[offset - 1] === "\r" && raw[offset] === "\n";
  return plainNoteText(raw.slice(0, between ? offset - 1 : offset)).length;
}

function rawOffset(raw: string, offset: number): number {
  let at = raw.startsWith(BOM) ? 1 : 0;
  for (let left = offset; left > 0; left--) at += raw.startsWith("\r\n", at) ? 2 : 1;
  return at;
}

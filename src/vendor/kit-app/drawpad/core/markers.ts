// vendored from obsidian-kit@0.164.3, src/apps/drawpad/core/markers.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Die Treffersuche „Cursor auf einem Link“ und die Endungsprüfung. Die Erkennung „trägt DrawPad-Metadaten“ (Spec § 4.4) liegt beim Schreiber der Datei: code-kit `pure/sketch-svg` (`carriesDrawPadMetadata`, `DRAWPAD_HEAD_CHARS`). */

/** Ist es ein Pfad auf eine SVG-Datei (Endung, ohne Rücksicht auf Groß- und Kleinschreibung)? */
export function isSvgPath(path: string): boolean {
  return /\.svg$/i.test(path);
}

export interface LinkCacheEntry {
  link: string;
  position: { start: { line: number; col: number }; end: { line: number; col: number } };
}

/** Der Linkziel-Text des Eintrags, der den Cursor umschließt (Zeile und Spalte, Ränder inklusive); bei Überschneidung der engste. `null`: der Cursor steht auf keinem Link. */
export function linkAtCursor(entries: readonly LinkCacheEntry[], cursor: { line: number; ch: number }): string | null {
  let best: LinkCacheEntry | null = null;
  for (const e of entries) {
    const { start, end } = e.position;
    const after = cursor.line > start.line || (cursor.line === start.line && cursor.ch >= start.col);
    const before = cursor.line < end.line || (cursor.line === end.line && cursor.ch <= end.col);
    if (!after || !before) continue;
    if (best === null || span(e) < span(best)) best = e;
  }
  return best === null ? null : best.link;
}
const span = (e: LinkCacheEntry): number => (e.position.end.line - e.position.start.line) * 100000 + (e.position.end.col - e.position.start.col);

/** Der Linktext ohne Alias, Größenangabe und Abschnitt: `Skizze.svg|300` und `Skizze.svg#x` meinen die Datei `Skizze.svg`. */
export function linkPathOf(link: string): string {
  const cut = link.search(/[|#^]/);
  return (cut < 0 ? link : link.slice(0, cut)).trim();
}

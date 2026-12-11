// vendored from obsidian-kit@0.147.1, src/apps/drawpad/core/markers.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Erkennung „trägt DrawPad-Metadaten“ an einem Textanfang (Spec § 4.4: der Knopf an der Einbettung erscheint nur an Skizzen von DrawPad) und die Treffersuche „Cursor auf einem Link“.
 *  Der Schreiber (`writeSketchSvg`, code-kit) legt `<metadata id="drawpad">` mit `"format":"drawpad/1"` gleich hinter den Kopf der Datei; ein Anfang von `DRAWPAD_HEAD_CHARS` Zeichen genügt, die Erkennung prüft
 *  nur ihn. Gelesen wird die Datei vom Aufrufer (`embed-buttons.ts`) über `vault.cachedRead`, also aus Obsidians Zwischenspeicher und einmal je Pfad und `mtime`;
 *  ein Teillesen über den Adapter wäre an jedem Gerät eigener Code für eine Datei von etwa 1 MB, die Obsidian für die Einbettung ohnehin liest. Das ist eine Vorauswahl für die Oberfläche, kein Urteil über die Datei: ob sie unverändert und lesbar ist, entscheidet beim Öffnen `readSketchSvg` (Prüfsumme, Schema). */

/** So viele Zeichen vom Anfang der Datei genügen, um die Metadaten zu sehen. */
export const DRAWPAD_HEAD_CHARS = 2048;

/** Trägt dieser Textanfang die Metadaten einer Skizze von DrawPad? */
export function carriesDrawPadMetadata(head: string): boolean {
  const text = head.length > DRAWPAD_HEAD_CHARS ? head.slice(0, DRAWPAD_HEAD_CHARS) : head;
  const at = text.indexOf("<metadata id=\"drawpad\">");
  return at >= 0 && text.indexOf("\"format\":\"drawpad/1\"", at) > at;
}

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

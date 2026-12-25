# Aufnahme-Vertrag für die README-Bilder

Was jedes Bild zeigen muss und wie es entsteht. Erzeugt von `scripts/shots.ts` (`npm run shots`), geprüft von `npm run shots:check`.
Der Bild-Standard (Klassenbreiten, Budgets, Einbettungsform) ist workspace-weit und wird hier nicht wiederholt: `_docs/readme/readme-spec.json`, Block `images`.

## Motive

| Datei | Klasse | referenziert von | muss zeigen |
|---|---|---|---|
| `hero.png` | hero | `README.md`, `README.de.md` | Das Skizzen-Fenster in einem iPad-Querformat-Fenster (1180 × 820), helles Theme, breite Leiste (Stift, Radierer, drei Farben, drei Breiten, Rückgängig, Wiederholen, Fertig, Verwerfen) und eine Handskizze: Sonne, Hügel, Haus, Weg, Baum in drei Farben. |
| `embed.png` | feature | `README.md`, `README.de.md` | Dieselbe Skizze als Bild in einer Notiz (Lesesicht) mit dem Stift-Knopf unten links im Bild. |
| `phone-toolbar.png` | detail | `README.md`, `README.de.md` | Die kompakte Leiste bei einem 430 px breiten Fenster: Stift und Radierer als Symbolknöpfe, Farbe und Strichbreite als je ein Knopf mit dem Namen der Wahl, Rückgängig und Wiederholen als Symbole, in zwei Zeilen; darunter ein Strich. Als Vorschaubild verlinkt auf die Vollauflösung. |
| `settings.png` | detail | `README.md`, `README.de.md` | Den Einstellungs-Tab ganz, von der Hilfe-Zeile bis zum Skizzen-Ordner („Sketch folder“), im Auslieferungszustand. Als Vorschaubild verlinkt auf die Vollauflösung. |

## Reproduktionsrezept

Aufgenommen wird in einer Zweitinstanz mit eigenem Profil und eigenem Port (Ports der Linie 9932 bis 9934), Obsidian 1.16.2 (die Mindestversion) ausdrücklich über `ASAR`; die reguläre Instanz wird nie angefasst.
Der Kopf von `scripts/shots.ts` nennt den Aufruf in einem Zug (`tools/obsidian-cdp/messlauf.sh` mit `RUNNER=shots`, Lock davor); `npm run shots -- --list` zeigt den Vertrag.

- Es gibt kein Skizzen-Material im Fixture. Das Rezept legt die Notiz „Garden plan“ an, ruft den Befehl „New sketch“ und zeichnet mit echten Zeigerereignissen (Maus); die Striche sind deshalb gleichmäßig breit, ein Pencil zeichnet mit Druck. Der Lauf löscht Notiz und Skizzen am Ende wieder.
- Die Aufnahme-Sprache ist Englisch (`bereiteInstanzVor(…, { sprache: "en" })`), das Theme hell (`moonstone`), die Statusleiste für die Dauer des Laufs ausgeblendet (Sync-Symbol, gehört nicht zum Motiv).
- `phone-toolbar.png` entsteht in einem echten 430 px breiten Fenster, nicht in einer Emulation; zugeschnitten wird auf das Skizzen-Fenster bis etwas unter den Strich.

## Befund aus der Aufnahme (behoben)

Bis obsidian-kit 0.147.0 saß der Stift-Knopf in der Lesesicht unter dem Bild statt oben rechts darin (`span.internal-embed` ist ein Inline-Kasten, der Knopf bezog sich auf dessen Zeilenhöhe; gemessen: Oberkante 296 px unter der Bild-Oberkante). Seit 0.147.1 ist der Wirt ein Inline-Block; der GUI-Smoke-Punkt C4 misst Lesesicht und Live-Vorschau und ist grün (Knopf 8 px unter der Bild-Oberkante). `embed.png` entstand danach in der Lesesicht. Inzwischen setzt der vendorte Stand den Knopf unten links ins Bild; die Aufnahme vom 2026-12-24 zeigt diesen Stand.

## Status

Vier von vier Bildern stehen (2026-12-11; `embed.png` neu am 2026-12-24, `settings.png` neu am 2026-12-25 mit Obsidian 1.16.2, die übrigen noch mit 1.15.1). `settings.png` zeigt den Platzhalter „Attachment folder“, den es ab obsidian-kit 0.168.0 gibt; das Bild gehört also in ein Release mit mindestens diesem Kit-Stand.

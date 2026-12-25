# Aufnahme-Vertrag für die README-Bilder

Was jedes Bild zeigen muss und wie es entsteht. Erzeugt von `scripts/shots.ts` (`npm run shots`), bis auf den Clip `hero-clip.webp`; geprüft von `npm run shots:check`.
Der Bild-Standard (Klassenbreiten, Budgets, Einbettungsform) ist workspace-weit und wird hier nicht wiederholt: `_docs/readme/readme-spec.json`, Block `images`.

## Motive

| Datei | Klasse | referenziert von | muss zeigen |
|---|---|---|---|
| `hero-clip.webp` | hero-video | `README.md`, `README.de.md` (Kopf, Unterschrift darunter) | Der README-Clip aus clipwerk (`plugins/drawpad`, gebaut mit `bin/plugin-stueck drawpad`) aus der Aufnahme `zeichnen/` (§ Store listing; aufgenommen bei Commit `143f25d`, DrawPad 0.2.0, Obsidian 1.16.2): Eine Geburtstagstorte entsteht Strich für Strich, Klick auf „Done“, die Skizze steht in der Notiz. Jede Handlung wird vorher angesagt, der Rest des Fensters ist abgedunkelt. 12 s, 1280 px breit, animiertes WebP, eingebettet mit `width="800"`. Entsteht nicht mit `npm run shots`, wird von Hand kopiert. |
| `embed.png` | feature | `README.md`, `README.de.md` | Eine Handskizze (Sonne, Hügel, Haus, Weg, Baum in drei Farben) als Bild in einer Notiz (Lesesicht) mit dem Stift-Knopf unten links im Bild. |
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

Drei von drei Bildern stehen (2026-12-11; `embed.png` neu am 2026-12-24, `settings.png` neu am 2026-12-25 mit Obsidian 1.16.2, `phone-toolbar.png` noch mit 1.15.1). `settings.png` zeigt den Platzhalter „Attachment folder“, den es ab obsidian-kit 0.168.0 gibt; das Bild gehört also in ein Release mit mindestens diesem Kit-Stand. Am Kopf der README steht seit 2026-12-25 der Clip `hero-clip.webp` statt `hero.png`.

## Store listing

The pictures for the Obsidian store and the README clip are composed in clipwerk from recordings of this repo, made by `scripts/listing.ts` (`npm run listing`). It never touches the images above; the finished clip is copied to `hero-clip.webp` by hand. The output (`out/listing/`) is not tracked; next to each picture lies a JSON file with its size, the font size of the main spot, commit, versions and date.

State: default theme in dark (the paper of a sketch stays light), no sidebars, no ribbon, no status bar, native menus off so the colour menu is Obsidian's own, "Low-latency drawing" off so a running stroke is certainly part of the recording. Desktop at normal zoom (three image pixels per CSS pixel, four for `fenster`); phone in Obsidian's mobile emulation, 440 × 956, four image pixels per CSS pixel. The emulation is not the device: on an iPhone, saving, drawing on and drawing with a finger are still unmeasured.

The sketches are drawn during the run with real mouse events from the fixed strokes in `fixture/listing/strokes.json` (a birthday cake, a table plan, a way to the party; grid 100 × 70). No pen and no pressure, so every line has one width. The note is `fixture/listing/notes/Robin's birthday.md`. At the end, also after an error, the staging vault is rebuilt as `npm run shots -- --setup` leaves it.

| Recording | Must show |
|---|---|
| `ergebnis` | The note **Robin's birthday** in reading view with the line "Cake for Saturday" and the finished cake, the pen button on the picture. |
| `vorher`, `nachher` | The drawing area of one and the same sketch, opened with the pen button: first without candles, then with three lit candles. Same crop. |
| `fenster` | The drawing window with the finished cake; on the desktop the wide toolbar with Black, Blue and Red next to each other, on the phone the compact one. |
| `kachel-torte`, `kachel-tisch`, `kachel-weg` | The cake, a table with six chairs, two roads with a house and a cross, each on the drawing area (discarded afterwards). |
| `<name>-mobil` | The same on the phone; `ergebnis-mobil` and `fenster-mobil` show the whole screen. |
| `zeichnen/` | Sequence in a 370 × 408 window: the cake grows stroke by stroke, click **Done**, the note shows it. The run fails without a result unless the file holds nine strokes in their colours, the note links it, the picture is loaded and no link text is visible, and every frame inside a running stroke differs from the one before. After **Done** the driver moves the cursor to the first line of the note, as a click there would, so that Live Preview shows the picture and not its link. Next to it, `clip.json` holds the times and places for `stueck.json`. |

```bash
npm run build && npm run shots -- --setup
npm run listing -- --port <port>                    # everything; --only zeichnen,nachher for a selection
```

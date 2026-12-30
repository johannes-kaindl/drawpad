# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) (without a `v` prefix).

## [Unreleased]

## [0.2.2] — 2026-12-30

### Fixed

- The link to a new sketch goes where the cursor was when you started it, also if the note was edited, synced, renamed or closed meanwhile. If that place cannot be found for certain, nothing is written and a message names the sketch and the note. Before, the link could end up in another note opened in the same tab.
- If the note cannot be saved, the message says so and names the sketch. Before, it counted as linked.
- Discarding a sketch removes its link first. If the link cannot be removed for certain, or another note links to the sketch, the sketch stays and a message says so.
- A sketch requested by another plugin no longer puts a link into the open note.
- Rare losses of settings: a damaged `data.json` arriving from another device on a device that has none yet is no longer overwritten by your next change, and changes are still saved when the start of the plugin failed after reading its settings.

## [0.2.1] — 2026-12-26

### Changed

- If `data.json` is there but cannot be read (damaged or half synced), the plugin does not start. Until now it started with default settings. The file stays as it is. A notice names it and offers “Start over with default settings”, which keeps the damaged file under another name. As soon as a readable version arrives, for example from Obsidian Sync, the plugin starts by itself.

### Fixed

- Inserting or discarding a sketch beside a numbered list no longer changes the numbers of your own lines. Until now `24. December` could become `6. December`.
- If a settings change cannot be saved, for example on a full disk, a notice says so. Until now it was lost without a message when Obsidian closed.
- On a phone, the buttons of the sketch window no longer sit under the clock and the Dynamic Island, where a finger could not reach them. Tried on an iPhone: drawing, changing the colour and tapping **Done** work in portrait, and in landscape no button sits under the edges of the screen. Tablets and Android have not been tried.

### Documentation

- Troubleshooting explains what to do when the settings file cannot be read.
- The README no longer says that the line follows the pressure of every Apple Pencil: the iPad measured so far reports only one fixed value.
- SECURITY.md names every file DrawPad reads and writes.

## [0.2.0] — 2026-12-24



### Added

- Optional sketch folder for new sketches; empty keeps Obsidian’s attachment folder.
- DrawPad settings now say when the pen on this device reports only one pressure value, so the line keeps one width.

## [0.1.3] — 2026-12-22

### Changed

- README and docs: removed outdated 'not published yet' notes.
- Internal: updated the vendored obsidian-kit and code-kit modules.

## [0.1.2] — 2026-12-17

### Fixed

- The edit button on an embedded sketch sits at the bottom left, so Obsidian's own edit button no longer covers it in Live Preview.

## [0.1.1] — 2026-12-13

### Changed

- Minimum point distance is a number field; percent-encoded sketch embeds get the edit button.

## [0.1.0] — 2026-12-11

### Added

- First version of DrawPad: sketches and short handwritten notes with a pen, a finger or the mouse, saved as one SVG file per sketch in your vault. The raw points of every stroke are stored inside the SVG, so a sketch can be continued later; the picture shows ink on paper in the light and in the dark theme.
- Commands "New sketch", "Continue sketch…" and "Continue selected sketch", a ribbon icon, an entry in the editor menu and "Continue in DrawPad" in the file menu of a sketch.
- A pen button on every embedded sketch (reading view and live preview) continues it; the button is at least 44 px and has an accessible name.
- Full-screen drawing window with pen, eraser, three colours, three line widths, undo, redo, pan and zoom; a compact toolbar on narrow screens; "Discard" removes the file and the link again.
- A sketch that was not written by DrawPad, or was changed since, is never overwritten; it can be used as a template for a new sketch.
- Settings for the feel of the pen: stroke width, smoothing, pressure influence, pressure curve, minimum point distance, predicted and coalesced points, low-latency drawing, paper on or off, how a finger behaves (per device) and an optional pressure measurement (off by default).
- Plugin API v1 (`app.plugins.plugins.drawpad.api`, `requestSketch`) so other plugins can ask for a sketch; they keep working without DrawPad.

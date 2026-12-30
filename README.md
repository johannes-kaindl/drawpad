# DrawPad

> 🇬🇧 English · [🇩🇪 Deutsch](README.de.md)

**Sketches and short handwritten notes with a pen, a finger or the mouse, saved as one SVG file in your vault, and a drawing surface that other plugins can ask for.**

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![Docs: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-DOCS) ![Platform](https://img.shields.io/badge/platform-Obsidian%201.16.2%2B%20%C2%B7%20desktop%20%26%20mobile-7c3aed)

<p align="center"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/hero-clip.webp" width="800" alt="The DrawPad window: a birthday cake with three candles is drawn stroke by stroke, a click on Done closes the window, and the sketch sits in the note Robin's birthday."></p>

<p align="center">Draw, press Done, and the sketch sits in your note. Drawn with a mouse; picking the colours is cut out.</p>

DrawPad is made for the iPad with the Apple Pencil, and it works the same with a graphics tablet, a mouse or a finger. A sketch is an ordinary SVG file in your vault. It sits in a note as a normal image, every plugin and every browser can read it, and Obsidian Sync transfers it in its default setting. Nothing leaves your device: the plugin makes no network requests.

## Images

A sketch sits in a note as a normal image, with a pen button in its corner that opens it again.

<img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/embed.png" alt="A note with a short text and an embedded sketch of a house, hills, a tree and a sun; a pen button sits in the bottom left corner of the picture" width="820">

On a phone the toolbar shrinks to icon buttons, with colour and line width as one button each. Click the preview for the full picture.

<a href="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/phone-toolbar.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/thumbs/phone-toolbar.png" alt="The compact toolbar in a narrow window: pen and eraser as icons, colour and line width as one button each, undo and redo as icons, then Done and Discard, with one stroke drawn below" width="380"></a>

The settings tab, in full. Click the preview for the full picture.

<a href="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/settings.png"><img src="https://raw.githubusercontent.com/johannes-kaindl/drawpad/main/docs/images/thumbs/settings.png" alt="The DrawPad settings tab from the help row to the sketch folder: pen sliders, input toggles, paper, finger setting, restore defaults, the option to record pressure samples and the sketch folder" width="380"></a>

## Features

- **One file per sketch** — `<name>.svg`, no second file next to it. The raw points of every stroke are stored inside the SVG, so you can continue a sketch later; the picture itself shows ink on paper, in the light and in the dark theme.
- **Full-screen drawing window** — a note shows only the picture and keeps scrolling freely. A pen button on every embedded sketch opens the window; the file menu and a command do the same.
- **Pen, eraser, three colours, three widths, undo and redo** — colours carry a name as text, never colour alone. The eraser removes whole strokes.
- **Pressure, where the pen delivers it** — DrawPad maps the range of pressure a pen reports onto the full range of the line. On the iPad measured so far, the Apple Pencil reports only one fixed value to Obsidian, so a line keeps one width there, and the settings say so.
- **A surface without edges** — pan and zoom (0.25 to 4 times) while you draw; the file is cut to what you drew plus a margin.
- **Settings for the feel of the pen** — width, smoothing, pressure influence, pressure curve, minimum distance, predicted points, paper on or off, and how a finger behaves.
- **Safe with foreign files** — a sketch that was changed elsewhere, or an SVG from another source, is never overwritten; DrawPad offers it as a template for a new sketch.
- **A surface for other plugins** — they call `requestSketch` and get the drawing back as SVG or PNG (see *For plugin developers*), and they keep working without DrawPad.

## Requirements

- **Obsidian 1.16.2+**, desktop and mobile.
- Nothing else. The plugin makes no network requests and needs no account.
- For the best result on the iPad, turn off *Scribble* for the pencil (see *Pencil, finger and mouse*).

## Install

The plugin can be installed in three ways.

### From Obsidian's Community plugins browser

Recommended: **Settings → Community plugins → Browse**, search for *DrawPad*, **Install**, **Enable**.

### Manually

Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/johannes-kaindl/drawpad/releases/latest), copy them into the folder `drawpad` inside your vault's plugin folder (`<vault>/.obsidian/plugins/`) and enable the plugin under **Settings → Community plugins**.

### With BRAT

Add `johannes-kaindl/drawpad` as a beta plugin in the BRAT plugin.

## Usage

1. Run the command **New sketch** (or use the ribbon icon or the editor's context menu). The drawing window opens full screen.
2. Draw. Pick the pen, the eraser, a colour and a width in the bar at the top. *Undo* and *Redo* are there too.
3. Press **Done**. DrawPad saves the file in your attachment folder (the folder you set under Settings → Files and links), or in the folder you choose for new sketches in DrawPad’s settings, and puts the link where the cursor was when you started the sketch, also if the note was edited or renamed meanwhile. If that place cannot be found for certain, nothing is written and a message names the sketch and the note. Without an open note, or when another plugin asked for the sketch, only the file is created.
4. **Draw on later:** tap the pen button on the embedded sketch, or use *Continue in DrawPad* in the file menu, or the command *Continue sketch…*, or put the cursor on the link and run *Continue selected sketch*.
5. **Discard** asks first. For a new sketch it removes the link and moves the file to the trash; if the link cannot be removed for certain, or another note links to the sketch, the sketch stays; for an existing one it puts the earlier state back.

While you draw, DrawPad saves about ten seconds after your last change, so a crash loses little, and never after every stroke. A sketch with no strokes creates nothing.

### Pencil, finger and mouse

| Input | What it does |
|---|---|
| Pencil or pen | draws and erases |
| One finger, on a device where a pen has been seen | moves the surface |
| Two fingers | zoom and move (0.25 to 4 times) |
| Palm | ignored |
| One finger on a device without a pen (iPhone) | draws; two fingers move |
| Mouse, left button | draws; space plus drag, middle button or two fingers on the trackpad moves; Ctrl or Cmd plus wheel zooms |

The setting **Finger** has three positions: *Automatic* (the finger draws until a pen has been seen on this device, then it moves), *Always draws* and *Never draws*. The setting and the memory of a seen pen belong to the device and are not synced, so an iPhone does not turn into an iPad.

**Scribble on the iPad:** Scribble (Settings → Apple Pencil) can take quick strokes before they reach Obsidian. If strokes are missing or short, turn it off and try again. Whether it matters for DrawPad is still to be measured on the iPad and will be noted here.

## Configuration

Settings → DrawPad. Help comes first, then the pen: width, smoothing, pressure influence, pressure curve and minimum distance; then *Show predicted points*, *Use coalesced events*, *Low-latency drawing*, *Paper under the strokes* and *Finger*; at the end *Record pressure samples* (off by default) and the *Sketch folder*. *Restore defaults* sets the pen back to the values that felt right on the iPad. Commands have no default hotkeys.

`data.json` holds the settings. If you switch on *Record pressure samples*, the samples go into a file in the plugin folder; they contain no coordinates. The finger setting and the memory of a seen pen live in the local storage of the device.

## For plugin developers

DrawPad owns the pen settings, the storage of sketches and a small plugin API (version 1). Your plugin does not depend on it: it calls the drawing surface from the kit (`requestSketch` in [obsidian-kit](https://git.jkaindl.de/jkaindl/obsidian-kit)). If DrawPad is installed and ready, DrawPad answers and uses the user's pen settings and file storage; otherwise the kit opens the same surface with the defaults. The call never fails because DrawPad is missing.

```ts
const result = await requestSketch(app, {
  caller: "my-plugin",                          // your plugin id
  frame: { width: 1024, height: 1024 },         // optional fixed frame, e.g. for image-to-image
  background: { png, opacity: 0.4 },            // optional template under the surface, never saved in the file
  save: { notePath: null },                     // or false: store nothing in the vault
  signal,                                       // optional AbortSignal
});
if (result) {
  const svg = result.svg;                       // always
  const png = await result.toPng({ width: 1024 }); // bytes, or an error value
}
```

`null` means the user cancelled. Errors are values (`too-large`, `decode-failed`, `unsupported`), never exceptions. DrawPad's own API has the same shape: `app.plugins.plugins.drawpad.api` with `version: 1` and `requestSketch(options)`. The kit holds the contract and its guard `isDrawPadApi`.

## How it works

The drawing surface is a building block of obsidian-kit; this plugin is a thin shell around it and its first host. The SVG is the source: its metadata hold the raw points, and the paths are drawn from them. When the metadata and the paths disagree, or the metadata are missing, the file was changed elsewhere and DrawPad opens it only as a template. A foreign SVG is checked first and shown only as an image, never inserted into the page. Notes, recognition of handwriting and pictures are not part of DrawPad: text recognition belongs to Image to Markdown.

### Limits

- A sketch has a limit on strokes and file size. When it is full, the window says so and offers *Done*; the strokes you already drew stay.
- The first release has no notebooks, pages, shapes, lasso, text tool, layers or PDF annotation, and no double tap or squeeze on the pencil (those do not reach a plugin).
- Drawing directly inside a note is a later step.

## Documentation

- [Documentation index](https://github.com/johannes-kaindl/drawpad/blob/main/docs/README.md)

## License

Code: AGPL-3.0-or-later ([LICENSE](LICENSE)). Documentation: CC BY-SA 4.0 ([LICENSE-DOCS](LICENSE-DOCS)). Dual-license option: [LICENSING.md](LICENSING.md).

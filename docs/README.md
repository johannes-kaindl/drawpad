# DrawPad — documentation

DrawPad saves sketches and handwritten notes as SVG files in your vault.

## Getting started

The [README](../README.md) explains what DrawPad does and which input does what; read that first.

1. **Draw a new sketch.** Run *New sketch* from the command palette (or the ribbon icon, or the editor's context menu). The drawing window opens full screen. Draw with the pen, a finger or the mouse; nothing is written until you draw something.
2. **Finish.** Press *Done*. The sketch is saved as an SVG file in your attachment folder (or the sketch folder you set in DrawPad’s settings) and a link to it stands at the cursor of the note you were in.
3. **Draw on.** Every embedded sketch made with DrawPad carries a pen button; the file menu has *Continue in DrawPad*; the command *Continue sketch …* lets you pick a file.

## Troubleshooting

- **A sketch opens only as a template.** The file was changed outside DrawPad (for example in an SVG editor) or it is a foreign SVG. DrawPad does not overwrite foreign content; it offers a new sketch with the old picture underneath.
- **The pen draws nothing on the iPad.** Scribble may take strokes before they reach Obsidian. Turn it off under Settings → Apple Pencil on the iPad and try again.
- **A finger moves the sketch instead of drawing.** On a device where a pen was seen once, the finger pans. Change *Finger* in the plugin settings to *Finger always draws*.

### DrawPad does not start

> DrawPad has not started, because its settings file cannot be read (…).

**Cause:** the plugin's `data.json` is damaged, only half synced or held by another program. Until it can be read, the commands, the ribbon icon, the menu entries, the pen button on embedded sketches and the settings are missing, and other plugins cannot open the drawing window. Your sketches stay visible in your notes. The settings file stays as it is. If you closed the notice, **DrawPad: Check settings file** in the command palette shows it again.

**Fix:** if a sync is still running or another program is using the file, let it finish. Otherwise restore the file from a backup or from the version history of Obsidian Sync. DrawPad then starts by itself.

If there is no good version, press **Start over with default settings** in the notice. All settings go back to their defaults, your sketches are not touched. Your synced devices get the new settings too. The damaged file stays in the plugin folder as `data-unreadable-….json`. Delete it when you no longer need it.

> DrawPad: The damaged settings file could not be renamed, so nothing was changed (…).

**Fix:** check whether the file is write-protected or in use by another program, then run **DrawPad: Check settings file** and try again.

## Getting help

If none of this helps, [open an issue on GitHub](https://github.com/johannes-kaindl/drawpad/issues).

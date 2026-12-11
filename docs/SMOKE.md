# GUI smoke checklist (maintainer material)

Runs with `npm run smoke:gui -- --port <port>` against a second Obsidian instance with its own profile. One call with `tools/obsidian-cdp/messlauf.sh` in the parent workspace builds, sets up the staging vault, starts the instance, runs the driver and stops the instance (recipe, ports 9932 to 9934 and the explicit Obsidian 1.15.1 file in the header of `scripts/gui-smoke.ts`). The fixture vault is `fixtures/vault/` and is rebuilt by `npm run smoke:gui -- --setup`.

**Stand:** all ten check points are written against the real app (obsidian-kit 0.147.0) and run in one call of `tools/obsidian-cdp/messlauf.sh`. Strokes are drawn with real pointer events (`Input.dispatchMouseEvent`, mouse); the pen and the finger are not driven. C2 triggers the `file-menu` event with a stand-in menu object, not with a right click.

## Check points

| # | What is measured | How |
|---|---|---|
| A1 | Plugin loaded, restricted mode of a fresh profile lifted | `app.plugins.plugins["drawpad"]` exists after a disable and enable |
| A2 | `api.version === 1` and `api.requestSketch` is a function | read in the renderer |
| A3 | The commands "New sketch", "Continue sketch …" and "Continue selected sketch" exist with the prefix `drawpad:` | `app.commands.listCommands()` |
| B1 | "New sketch" creates the file and the link at the first save; without a stroke nothing is created | real pointer events in the window, "Done" clicked, attachment folder and note read |
| B2 | "Discard" (after the confirmation) removes the file (trash) and the link again | note and folder read |
| C1 | The pen button on an embedded sketch is at least 44 px high and wide and has a non-empty `aria-label` | `getBoundingClientRect` and attribute in the reading view |
| C2 | The file menu of an `.svg` file with DrawPad metadata offers "Continue in DrawPad" | `app.workspace.trigger("file-menu", …)` with a `Menu` |
| C3 | "Continue sketch …" opens the file picker and lists only `.svg` files | command by id, list read |
| D1 | The toolbar of the full-screen window is reachable (nothing covers it) | `messeErreichbarkeit` of the bridge |
| D2 | The settings tab starts with the help row | settings window attached with `attachTo("settings")` |

Pictures are looked at by the session that runs the driver; a DOM check is no proof of layout.

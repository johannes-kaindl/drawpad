// Verdrahtung der Plugin-Hülle: die Klasse ruft die App, das Manifest trägt die vereinbarte Identität, und die styles.css ist die erzeugte Fassung der vendorten CSS-Konstanten. Die Fachtests laufen in obsidian-kit (`tests/apps/drawpad/`).
// Läuft erst nach dem Kit-Merge und dem Vendoring (`src/vendor/kit-app/drawpad`); bis dahin ist `npm test` an dieser Datei rot, der Rest des Gates (Wächter, Lint der Skripte) läuft.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { findVendoredCss, missingKitCss } from "./vendor/kit/kit-css";
import DrawPadPlugin from "../src/main";
import * as app from "../src/vendor/kit-app/drawpad";
import { buildStyles } from "../scripts/build-styles.mjs";

vi.mock("../src/vendor/kit-app/drawpad", async (original) => ({ ...(await original<typeof app>()), mountDrawpad: vi.fn() }));

const read = (p: string): Record<string, unknown> => JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;

describe("Plugin-Hülle", () => {
  it("onload ruft mountDrawpad mit dem Plugin", async () => {
    const plugin = Object.create(DrawPadPlugin.prototype) as DrawPadPlugin;
    await plugin.onload();
    expect(app.mountDrawpad).toHaveBeenCalledWith(plugin);
  });
});

describe("Identität", () => {
  const manifest = read("manifest.json");
  const pkg = read("package.json");
  it("manifest trägt die vereinbarte Identität", () => {
    expect(manifest.id).toBe("drawpad");
    expect(manifest.name).toBe("DrawPad");
    expect(manifest.isDesktopOnly).toBe(false);
    expect(manifest.minAppVersion).toBe("1.15.1");
    expect(manifest.author).toBe("Johannes Kaindl");
  });
  it("package.json folgt dem Manifest und der Lizenz", () => {
    expect(pkg.version).toBe(manifest.version);
    expect(pkg.license).toBe("AGPL-3.0-or-later");
  });
  it("versions.json deckt die Manifest-Version", () => {
    expect(read("versions.json")[manifest.version as string]).toBe(manifest.minAppVersion);
  });
});

describe("styles.css", () => {
  const css = readFileSync("styles.css", "utf8");
  it("ist die erzeugte Fassung (nach jedem Neu-Vendoring: npm run styles)", () => {
    expect(css).toBe(buildStyles());
  });
  it("trägt jede *_CSS-Konstante der vendorten Bausteine wortgleich, ohne Einsetzungs-Rest", () => {
    const dir = "src/vendor/kit-obsidian";
    expect(findVendoredCss(dir).length).toBeGreaterThan(0);
    expect(missingKitCss(dir, css)).toEqual([]);
    expect(css).not.toContain("${");
  });
});

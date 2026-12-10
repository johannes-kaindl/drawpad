// Plugin-Hülle: der ganze Code liegt in der App `drawpad` von obsidian-kit (vendort nach `src/vendor/kit-app/drawpad/`, `tools/kit-sync`).
// Die Plugin-API v1 (`app.plugins.plugins.drawpad.api`, `requestSketch`) legt `mountDrawpad` an dieses Objekt (Muster pseudonymizer).
import { Plugin } from "obsidian";
import { mountDrawpad } from "./vendor/kit-app/drawpad";

export default class DrawPadPlugin extends Plugin {
  async onload(): Promise<void> {
    await mountDrawpad(this);
  }
}

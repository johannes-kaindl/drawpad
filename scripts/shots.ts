/**
 * Aufnahme-Treiber für die README-Bilder — fährt den Vertrag aus `docs/images/README.md` gegen ein LAUFENDES Obsidian (Zweitinstanz, eigenes Profil, eigener Port).
 *
 * Die Skizzen entstehen im Lauf selbst: das Plugin legt sie an (Befehl „New sketch“), gezeichnet wird mit echten Zeigerereignissen (`scripts/sketch-input.ts`).
 * Es gibt kein Skizzen-Material im Fixture; `fixtures/vault` trägt nur die Notiz und die Konfiguration, der Rest ist dieses Rezept (`ZEICHNUNG`, `NOTIZ`).
 *
 * Lauf (ein Aufruf, frisches Profil; Lock und Variablen wie im Kopf von `scripts/gui-smoke.ts`):
 *
 *   export REPO=<Ordner des Plugins unter obsidian-plugins> VAULT=drawpad PORT=9932 RUNNER=shots SMOKE_ARGS="--out docs/images" \
 *     STAGING_VAULTS_DIR=<Staging-Wurzel> ASAR=<obsidian-1.15.1.asar> PILOT_ASAR=<dieselbe Datei> \
 *     && python3 ~/.claude/hooks/obsidian-cdp-lock.py acquire --label drawpad --intent "README-Bilder" --exclusive focus --port 9932 --ttl 900 --warten 540 \
 *     && ../../tools/obsidian-cdp/messlauf.sh
 *
 *   npm run shots -- --list              Vertrag anzeigen
 *   npm run shots -- --setup             Staging-Vault aus `fixtures/vault` bauen (braucht STAGING_VAULTS_DIR)
 *   npm run shots -- --port <p> [--only hero.png] [--out docs/images]
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { cwd } from "node:process";

import { parseArgs, runDriver } from "../../../tools/obsidian-cdp/bilanz.js";
import { attachTo, bereiteInstanzVor, clickReal, pollUntil, requireUntil, requireVisible, schliesseEinstellungen, type Cdp } from "../../../tools/obsidian-cdp/cdp.js";
import { boxOf, capture, setWindowSize, writeShot, type Rect, type ShotOptions } from "../../../tools/obsidian-cdp/shot.js";
import { buildVault, stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";
import { lehneLaunchAb } from "../../../tools/obsidian-cdp/zweitinstanz.js";
import { bogen, oeffneNotiz, svgDateien, warteAufFenster, warteBisZu, zeichne, type Box, type Spur } from "./sketch-input.js";

const REPO_NAME = "drawpad";
const PLUGIN_ID = "drawpad";
const NOTIZ = "Garden plan";

const MOTIVE = [
  { datei: "hero.png", klasse: "hero", zeigt: "Das Skizzen-Fenster auf einer iPad-Breite quer, hell, mit einer Handskizze (Sonne, Hügel, Haus, Baum) und der breiten Leiste" },
  { datei: "embed.png", klasse: "feature", zeigt: "Dieselbe Skizze als Bild in einer Notiz (Lesesicht) mit dem Stift-Knopf oben rechts am Bild" },
  { datei: "phone-toolbar.png", klasse: "detail", zeigt: "Die kompakte Leiste bei schmalem Fenster: Symbolknöpfe, Farbe und Strichbreite als je ein Knopf" },
  { datei: "settings.png", klasse: "detail", zeigt: "Den Einstellungs-Tab ganz, von der Hilfe-Zeile bis zur Messung" },
] as const;

const warte = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const q = (s: unknown): string => JSON.stringify(s);

/** Ein Kreis (Pixelradius `r`) um (`cu`, `cv`) in Flächenbruchteilen, als Spur. */
function kreis(box: Box, cu: number, cv: number, r: number, von = 0, bis = 2 * Math.PI, n = 28): Spur {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const a = von + ((bis - von) * i) / n;
    out.push([cu + (r * Math.cos(a)) / box.width, cv + (r * Math.sin(a)) / box.height]);
  }
  return out;
}

/** Teilt einen Linienzug in dichte Punkte: die Maus liefert sonst nur die Eckpunkte, und die Glättung rundet jede Ecke zu einer Kurve. */
function linie(punkte: Spur, je = 10): Spur {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < punkte.length - 1; i++) {
    const a = punkte[i] as readonly [number, number];
    const b = punkte[i + 1] as readonly [number, number];
    for (let k = 0; k < je; k++) out.push([a[0] + ((b[0] - a[0]) * k) / je, a[1] + ((b[1] - a[1]) * k) / je]);
  }
  const l = punkte[punkte.length - 1] as readonly [number, number];
  out.push([l[0], l[1]]);
  return out;
}

/** Die Skizze: Sonne mit Strahlen (rot), Hügel, Haus mit Dach, Tür und Fenster, Weg (schwarz), Baum (blau). Die Farbe wählt das Rezept über die Leiste. */
async function zeichneGarten(cdp: Cdp, box: Box, farbe: (name: "Black" | "Blue" | "Red") => Promise<void>): Promise<void> {
  const px = (x: number): number => x / box.width;
  const py = (y: number): number => y / box.height;
  const m = Math.min(box.width, box.height);
  const sx = 0.78, sy = 0.2;
  await farbe("Red");
  await zeichne(cdp, box, kreis(box, sx, sy, m * 0.075, 0, 2 * Math.PI, 36));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    await zeichne(cdp, box, linie([[sx + px(m * 0.105 * Math.cos(a)), sy + py(m * 0.105 * Math.sin(a))], [sx + px(m * 0.15 * Math.cos(a)), sy + py(m * 0.15 * Math.sin(a))]], 6));
  }
  await farbe("Black");
  await zeichne(cdp, box, bogen([[0.03, 0.46], [0.2, 0.33], [0.45, 0.43], [0.68, 0.32], [0.97, 0.46]], 14, 0.002));
  // Haus
  const hx = 0.2, hy = 0.6, hb = 0.18, hh = 0.24;
  await zeichne(cdp, box, linie([[hx, hy], [hx, hy + hh], [hx + hb, hy + hh], [hx + hb, hy], [hx, hy]], 12));
  await zeichne(cdp, box, linie([[hx - 0.02, hy + 0.005], [hx + hb / 2, hy - 0.15], [hx + hb + 0.02, hy + 0.005]], 14));
  await zeichne(cdp, box, linie([[hx + 0.065, hy + hh], [hx + 0.065, hy + 0.11], [hx + 0.115, hy + 0.11], [hx + 0.115, hy + hh]], 8));
  await zeichne(cdp, box, linie([[hx + 0.02, hy + 0.04], [hx + 0.055, hy + 0.04], [hx + 0.055, hy + 0.085], [hx + 0.02, hy + 0.085], [hx + 0.02, hy + 0.04]], 6));
  // Weg
  await zeichne(cdp, box, bogen([[hx + 0.075, hy + hh], [0.3, 0.9], [0.45, 0.94], [0.6, 0.97]], 10));
  await zeichne(cdp, box, bogen([[hx + 0.115, hy + hh], [0.34, 0.86], [0.5, 0.9], [0.66, 0.94]], 10));
  // Baum
  await farbe("Blue");
  await zeichne(cdp, box, linie([[0.69, 0.87], [0.693, 0.68]], 10));
  await zeichne(cdp, box, linie([[0.725, 0.87], [0.722, 0.68]], 10));
  await zeichne(cdp, box, bogen([[0.64, 0.7], [0.6, 0.58], [0.63, 0.47], [0.7, 0.42], [0.77, 0.47], [0.8, 0.58], [0.76, 0.7]], 12, 0.003));
  await farbe("Black");
}

async function waehleFarbe(cdp: Cdp, name: "Black" | "Blue" | "Red"): Promise<void> {
  await clickReal(cdp, `Array.from(document.querySelectorAll(".okit-sketch-toolbar button")).find((b) => b.getAttribute("aria-label") === ${q(name)} && b.getBoundingClientRect().width > 0)`);
  await warte(80);
}

async function klickeKnopf(cdp: Cdp, name: string): Promise<boolean> {
  return clickReal(cdp, `Array.from(document.querySelectorAll(".okit-sketch-toolbar button")).find((b) => b.getAttribute("aria-label") === ${q(name)} && b.getBoundingClientRect().width > 0)`);
}

async function neueSkizze(cdp: Cdp): Promise<Box> {
  await oeffneNotiz(cdp, NOTIZ, "source");
  await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
  const box = await warteAufFenster(cdp);
  if (!box) throw new Error("Das Skizzen-Fenster öffnete sich nicht");
  await warte(400);
  return box;
}

async function schliesseFenster(cdp: Cdp): Promise<void> {
  await klickeKnopf(cdp, "Done");
  await warteBisZu(cdp);
}

async function aufnahme(cdp: Cdp, name: string, clip: Rect | null, opts: ShotOptions, thumb = false): Promise<string> {
  const png = await capture(cdp, clip ?? undefined, 2);
  return writeShot(cdp, name, png, { ...opts, thumb });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  lehneLaunchAb(args, REPO_NAME);
  if (args.has("list")) { for (const m of MOTIVE) console.log(`${m.datei}  [${m.klasse}]  ${m.zeigt}`); return; }
  // Staging-Vault aus dem Fixture bauen (ohne Obsidian): derselbe Aufbau wie beim GUI-Smoke, von dort startet auch `listing.ts`.
  if (args.has("setup")) {
    for (const z of buildVault({ repoRoot: cwd(), vaultDir: stagingVaultDir(REPO_NAME), fixtureDir: join(cwd(), "fixtures/vault"), pluginId: PLUGIN_ID })) console.log(z);
    return;
  }
  const portArg = args.value("port");
  if (!portArg || !Number.isInteger(Number(portArg))) throw new Error("--port <Port> ist Pflicht (Zweitinstanz) — kein Standardport.");
  const port = Number(portArg);
  const out = resolve(cwd(), args.value("out") ?? "docs/images");
  const nur = args.value("only");
  mkdirSync(out, { recursive: true });
  const opts: ShotOptions = { outDir: out, captureWidth: 1200, thumbWidth: 380 };
  const soll = (d: string): boolean => nur === undefined || nur === d;

  const cdp = await attachTo("workspace", port, REPO_NAME);
  if (!cdp) throw new Error(`Kein Obsidian-Hauptfenster auf Port ${port} für Vault „${REPO_NAME}“.`);
  const meldungen: string[] = [];
  try {
    await requireVisible(cdp);
    const klar = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: "en" });
    console.log(`  (${klar.hinweis})`);
    const geladen = await cdp.evaluate<boolean>(`return Boolean(app.plugins.plugins[${q(PLUGIN_ID)}]);`);
    if (!geladen) throw new Error("Das Plugin drawpad ist nicht geladen.");

    // Ausgangszustand: Auslieferungseinstellungen, helles Theme, Notiz mit Text, keine Skizzen.
    await cdp.evaluate(`
      app.vault.setConfig("theme", "moonstone");
      app.vault.setConfig("showInlineTitle", false);
      app.vault.setConfig("readableLineLength", true);
      for (const f of app.vault.getFiles().filter((x) => x.extension === "svg")) await app.vault.delete(f, true);
      const text = "# Garden plan\\n\\nThe first idea for the back garden: the house on the left, the apple tree on the right and a path between them. Sketched on the iPad, kept as a plain image in this note.\\n\\n";
      let n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
      if (n) await app.vault.modify(n, text); else n = await app.vault.create(${q(NOTIZ)} + ".md", text);
      return true;
    `);
    // Die Statusleiste (Sync-Symbol) gehört nicht zum Motiv; der Stil lebt nur bis zum Ende des Laufs.
    await cdp.evaluate(`const st = document.createElement("style"); st.id = "drawpad-shots-style"; st.textContent = ".status-bar { display: none !important; }"; document.head.appendChild(st); return true;`);
    const vorher = await svgDateien(cdp);

    if (soll("hero.png") || soll("embed.png")) {
      await setWindowSize(cdp, 1180, 820);
      await warte(800);
      const box = await neueSkizze(cdp);
      await zeichneGarten(cdp, box, (n) => waehleFarbe(cdp, n));
      await warte(500);
      if (soll("hero.png")) {
        const g = await cdp.evaluate<Rect>(`return { x: 0, y: 0, width: innerWidth, height: innerHeight };`);
        meldungen.push(await aufnahme(cdp, "hero.png", g, opts));
      }
      await schliesseFenster(cdp);
      if (soll("embed.png")) {
        // Lesesicht: die Einbettung ist dort ein Inline-Kasten (`span.internal-embed`); der Knopf sitzt seit obsidian-kit 0.147.1 oben rechts im Bild.
        await setWindowSize(cdp, 1000, 760);
        await oeffneNotiz(cdp, NOTIZ, "preview");
        const da = await pollUntil<boolean>(cdp, `return Array.from(document.querySelectorAll(".internal-embed .okit-drawpad-embed-btn")).some((b) => b.getBoundingClientRect().width > 0);`, 12_000, 300);
        if (!da) throw new Error("Kein sichtbarer Knopf an der Einbettung in der Lesesicht");
        await cdp.evaluate(`const img = Array.from(document.querySelectorAll(".workspace-leaf.mod-active .internal-embed img")).find((i) => i.getBoundingClientRect().width > 0); if (img && !img.complete) await new Promise((r) => img.addEventListener("load", r, { once: true })); return true;`);
        await warte(600);
        const view = await boxOf(cdp, ".workspace-leaf.mod-active .markdown-reading-view", 0);
        const unten = await cdp.evaluate<number>(`const e = Array.from(document.querySelectorAll(".workspace-leaf.mod-active .internal-embed")).find((x) => x.getBoundingClientRect().width > 0); return e ? e.getBoundingClientRect().bottom : 0;`);
        if (!view || unten === 0) throw new Error("Keine Lesesicht gefunden");
        meldungen.push(await aufnahme(cdp, "embed.png", { ...view, height: Math.min(view.height, unten - view.y + 28) }, opts));
      }
    }

    if (soll("phone-toolbar.png")) {
      await setWindowSize(cdp, 430, 720);
      await warte(900);
      const box = await neueSkizze(cdp);
      await zeichne(cdp, box, bogen([[0.15, 0.3], [0.35, 0.1], [0.6, 0.36], [0.85, 0.16]], 10, 0.004));
      await warte(500);
      const kompakt = await cdp.evaluate<boolean>(`return Boolean(document.querySelector(".okit-sketch-toolbar.is-compact"));`);
      if (!kompakt) meldungen.push("WARNUNG phone-toolbar.png: die Leiste ist nicht kompakt (Fenster zu breit?)");
      const modal = await boxOf(cdp, ".okit-sketch-modal", 0);
      if (!modal) throw new Error("Kein Skizzen-Fenster für phone-toolbar.png");
      meldungen.push(await aufnahme(cdp, "phone-toolbar.png", { ...modal, height: Math.min(modal.height, box.y - modal.y + box.height * 0.46) }, opts, true));
      await klickeKnopf(cdp, "Discard");
      const bestaetigen = `Array.from(document.querySelectorAll(".modal-container .modal-button-container")).pop()?.querySelector("button:last-child")`;
      await requireUntil(cdp, `Boolean(${bestaetigen})`, "Kein Bestätigen-Knopf im Verwerfen-Dialog", 5000, 200);
      await clickReal(cdp, bestaetigen);
      await warteBisZu(cdp);
    }

    if (soll("settings.png")) meldungen.push(await settingsBild(cdp, port, opts));

    const rest = await svgDateien(cdp);
    meldungen.push(`Skizzen im Vault: vorher ${vorher.length}, jetzt ${rest.length}`);
  } finally {
    await cdp.evaluate(`
      document.getElementById("drawpad-shots-style")?.remove();
      for (const f of app.vault.getFiles().filter((x) => x.extension === "svg")) await app.vault.delete(f, true);
      const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
      if (n) await app.vault.delete(n, true);
      return true;
    `).catch(() => undefined);
    cdp.close();
  }
  for (const m of meldungen) console.log(`  · ${m}`);
}

/** Einstellungen sind ein eigenes Fenster; alles in einem Zug (es schließt sich, sobald ein anderes den Fokus bekommt). Auslieferungszustand: nichts gesetzt. */
async function settingsBild(cdp: Cdp, port: number, opts: ShotOptions): Promise<string> {
  await cdp.evaluate(`app.setting.open(); await new Promise((r) => setTimeout(r, 500)); app.setting.openTabById(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 1000)); return true;`);
  const fenster = await attachTo("settings", port, REPO_NAME);
  if (!fenster) return "settings.png — kein Einstellungen-Fenster gefunden";
  try {
    await fenster.send("Page.bringToFront");
    await setWindowSize(fenster, 1100, 1500);
    await fenster.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 2200, deviceScaleFactor: 2, mobile: false });
    await warte(700);
    const rahmen = await boxOf(fenster, ".vertical-tab-content", 0) ?? await boxOf(fenster, ".modal-content", 0);
    const unten = await fenster.evaluate<number>(`
      const c = document.querySelector(".vertical-tab-content") ?? document.querySelector(".modal-content");
      let max = 0;
      for (const el of c.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.height > 0 && r.width > 0) max = Math.max(max, r.bottom); }
      return max;
    `);
    if (!rahmen) return "settings.png — kein Inhaltsbereich";
    const box = { ...rahmen, height: Math.max(1, Math.min(rahmen.height, unten - rahmen.y + 16)) };
    const png = await capture(fenster, box);
    return await writeShot(fenster, "settings.png", png, { ...opts, thumb: true });
  } finally {
    await fenster.evaluate("window.close(); return true;").catch(() => undefined);
    fenster.close();
    await schliesseEinstellungen(cdp).catch(() => undefined);
  }
}

runDriver(main);

/**
 * GUI-Smoke — fährt die Prüfpunkte aus docs/SMOKE.md gegen ein LAUFENDES Obsidian (CORE-TEST-02 b).
 *
 * STAND: Gerüst (Welle 45, Linie drawpad, Helfer D). Gemessen werden heute nur die Punkte, die sich aus Obsidians öffentlicher Oberfläche
 * ergeben (Plugin aktiv, API `version: 1`, Befehle). Alle übrigen Punkte stehen in der Soll-Liste und zählen bis zur Messung als
 * „nichts gemessen“ (Exit 1); sie werden nach dem Kit-Merge gegen die echte App geschrieben (DOM-Anker der Zeichenfläche und der Einbettung
 * kennt erst die App). Der Treiber fährt NICHT vor dem Kit-Merge: `src/vendor/kit-app/drawpad` und damit `main.js` gibt es noch nicht.
 *
 * Soll-Liste (Spec § 4.4, § 5, § 6):
 *   A1 Plugin aktiv · A2 API `version: 1` und `requestSketch` · A3 Befehle „Neue Skizze“, „Skizze weiterzeichnen …“, „Ausgewählte Skizze weiterzeichnen“
 *   B1 Neue Skizze legt Datei UND Link an (erst beim ersten Speichern; ohne Striche nichts) · B2 Verwerfen entfernt Datei und Link
 *   C1 Weiterzeichnen-Knopf an der Einbettung, mindestens 44 px, mit `aria-label` · C2 Dateimenü „In DrawPad weiterzeichnen“ · C3 Befehl „Skizze weiterzeichnen …“
 *   D1 Verdeckungsprobe der Leiste im Vollbild-Fenster (`messeErreichbarkeit`) · D2 Einstellungen: Hilfe-Zeile zuerst
 *
 * ## Zweitinstanz (eigenes Profil, eigener Port — NICHT die reguläre Instanz 9222 anfassen; `--port` ist Pflicht)
 *
 * Ports der Linie drawpad in Welle 45: 9932 bis 9934. Obsidian 1.15.1 wird ausdrücklich gewählt, nie die Standardwahl (seit Dach `c0f3493`
 * bricht sie mit Exit 2 ab, wenn im Profil nur die Beta 1.16.0 liegt): `ASAR` für `messlauf.sh`, `PILOT_ASAR` für TS-Messskripte.
 *
 * Lauf: `tools/obsidian-cdp/messlauf.sh` (Dach, README § Messlauf in einem Aufruf) startet die Zweitinstanz, hält den Lock (`--exclusive focus`, davor, mit `export`)
 * und räumt auf; das Rezept steht nur dort. Für diesen Treiber, aus dem Plugin-Ordner und nach dem Kit-Merge:
 *
 *   export REPO=drawpad PORT=9932 STAGING_VAULTS_DIR=<Staging-Wurzel> \
 *     ASAR="$HOME/.cache/obsidian-plugins-planung/2026-12-05-w42/obsidian-1.15.1.asar" \
 *     PILOT_ASAR="$HOME/.cache/obsidian-plugins-planung/2026-12-05-w42/obsidian-1.15.1.asar" \
 *     && python3 ~/.claude/hooks/obsidian-cdp-lock.py acquire --label drawpad --intent "GUI-Smoke" --exclusive focus --port 9932 --ttl 900 --warten 540 \
 *     && ../tools/obsidian-cdp/messlauf.sh
 *
 * Der erste Lauf nach dem Anlegen eines Profils ist ein Aufwärmlauf und zählt nicht. Ein frisches Profil fragt „Trust author?“ und startet im
 * Restricted Mode — `bereiteInstanzVor` bestätigt den Dialog und hebt den Modus auf, bevor etwas gemessen wird.
 *
 * Bilanz: `createBilanz` mit Soll-Liste `PUNKTE` als Nenner (CORE-TEST-19). Exit 1 bei Rot ODER „nichts gemessen“, Exit 2 bei Abbruch.
 * Typen: `tsconfig.scripts.json` (im `gate` über `npm run typecheck:scripts`).
 */
import { join } from "node:path";
import { cwd } from "node:process";

import { createBilanz, parseArgs, runDriver } from "../../tools/obsidian-cdp/bilanz.js";
import { attachTo, bereiteInstanzVor, requireVisible } from "../../tools/obsidian-cdp/cdp.js";
import { buildVault, requireEigenerBuild, stagingVaultDir } from "../../tools/obsidian-cdp/vault.js";
import { lehneLaunchAb } from "../../tools/obsidian-cdp/zweitinstanz.js";

const REPO_NAME = "drawpad";
const PLUGIN_ID = "drawpad";
const REPO_ROOT = cwd();
const FIXTURE_DIR = join(REPO_ROOT, "fixtures/vault");

/** Soll-Liste aller Prüfpunkte — der Nenner der Bilanz (CORE-TEST-19). Ein nie aufgezeichneter Punkt zählt als „nichts gemessen“. */
const PUNKTE = [
  "A1 Plugin aktiv (Restricted-Mode-Guard)",
  "A2 API version 1 mit requestSketch",
  "A3 Befehle Neue Skizze, Skizze weiterzeichnen …, Ausgewählte Skizze weiterzeichnen",
  "B1 Neue Skizze legt Datei und Link an, ohne Striche nichts",
  "B2 Verwerfen entfernt Datei und Link",
  "C1 Weiterzeichnen-Knopf an der Einbettung mindestens 44 px mit aria-label",
  "C2 Dateimenü In DrawPad weiterzeichnen",
  "C3 Befehl Skizze weiterzeichnen … öffnet die Dateiwahl",
  "D1 Leiste im Vollbild-Fenster erreichbar (elementFromPoint)",
  "D2 Einstellungen: Hilfe-Zeile zuerst",
] as const;

const NACH_KIT_MERGE = "Gerüst: Messung folgt nach dem Kit-Merge gegen die echte App (Anker und Ablauf in docs/SMOKE.md)";

const bilanz = createBilanz({ punkte: PUNKTE });
const { record, unmeasured } = bilanz;

const q = (s: unknown): string => JSON.stringify(s);

function setup(): void {
  const vaultDir = stagingVaultDir(REPO_NAME);
  const log = buildVault({ repoRoot: REPO_ROOT, vaultDir, fixtureDir: FIXTURE_DIR, pluginId: PLUGIN_ID });
  console.log(`Staging-Vault gebaut: ${vaultDir}`);
  for (const l of log) console.log(`  · ${l}`);
  console.log("\nZweitinstanz starten (Rezept im Dateikopf), dann:\n  npm run smoke:gui -- --port <Port>");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  lehneLaunchAb(args, REPO_NAME);
  if (args.has("setup")) { setup(); return; }
  // Kein Standardport: die reguläre Instanz (9222) gehört anderen Sessions.
  const portArg = args.value("port");
  if (!portArg || !Number.isInteger(Number(portArg))) throw new Error("--port <Port> ist Pflicht (Zweitinstanz, Ports der Linie 9932 bis 9934) — kein Standardport.");
  const port = Number(portArg);

  console.log(`GUI-Smoke drawpad — Obsidian auf Port ${port}`);
  const cdp = await attachTo("workspace", port, REPO_NAME);
  if (!cdp) throw new Error(`Kein Obsidian-Hauptfenster auf Port ${port} für Vault „${REPO_NAME}“. Läuft die Zweitinstanz mit --remote-debugging-port? (siehe Kopfkommentar)`);

  const warnungen: string[] = [];
  try {
    await requireVisible(cdp);
    const klar = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: REPO_NAME, sprache: "en" });
    console.log(`  (${klar.hinweis})`);

    const vaultInfo = await cdp.evaluate<{ name: string; basePath: string; configDir: string }>(`
      return window.app ? { name: app.vault.getName(), basePath: app.vault.adapter.basePath, configDir: app.vault.configDir } : { name: "", basePath: "", configDir: "" };
    `);
    if (!vaultInfo.name) throw new Error("Obsidians `app` ist im Renderer nicht erreichbar.");
    console.log(`Vault: ${vaultInfo.name} (${vaultInfo.basePath})\n`);

    requireEigenerBuild(join(vaultInfo.basePath, vaultInfo.configDir, "plugins", PLUGIN_ID, "main.js"), join(REPO_ROOT, "main.js"), (m) => warnungen.push(m));

    // --- A · Grundlage ----------------------------------------------------------
    console.log("A · Grundlage");
    await cdp.evaluate(`try { await app.plugins.disablePlugin(${q(PLUGIN_ID)}); await app.plugins.enablePlugin(${q(PLUGIN_ID)}); } catch {} return true;`);
    const geladen = (await cdp.evaluate<{ g: boolean }>(`return { g: Boolean(app.plugins.plugins[${q(PLUGIN_ID)}]) };`)).g;
    record("A1 Plugin aktiv (Restricted-Mode-Guard)", geladen, geladen ? `Vault ${vaultInfo.name} (${klar.hinweis})` : `app.plugins.plugins.${PLUGIN_ID} fehlt — ${klar.hinweis}`);
    if (!geladen) throw new Error("Ohne geladenes Plugin ist jeder weitere Punkt gegenstandslos.");

    const api = await cdp.evaluate<{ version: unknown; hasRequest: boolean }>(`
      const a = app.plugins.plugins[${q(PLUGIN_ID)}].api;
      return { version: a ? a.version : null, hasRequest: Boolean(a) && typeof a.requestSketch === "function" };
    `);
    record("A2 API version 1 mit requestSketch", api.version === 1 && api.hasRequest, `version=${q(api.version)}, requestSketch=${api.hasRequest}`);

    // Die Befehlsnamen stammen aus den Sprachtexten der App (Spec § 5, englisch bei `sprache: "en"`); ein abweichender Wortlaut macht den Punkt rot und gehört dann in diese Muster.
    const befehle = await cdp.evaluate<string[]>(`return app.commands.listCommands().filter((c) => c.id.startsWith(${q(`${PLUGIN_ID}:`)})).map((c) => c.name);`);
    const hat = (muster: RegExp): boolean => befehle.some((n) => muster.test(n));
    const alleDrei = hat(/new sketch/i) && hat(/continue sketch/i) && hat(/continue selected sketch/i);
    record("A3 Befehle Neue Skizze, Skizze weiterzeichnen …, Ausgewählte Skizze weiterzeichnen", alleDrei, `Befehle: ${q(befehle)}`);

    // --- B bis D · nach dem Kit-Merge --------------------------------------------
    // Ablauf je Punkt (Anker kennt die App, nicht dieses Gerüst):
    //   B1  Befehl „New sketch“ im Fixture-Vault (Notiz „Sketch note“ offen), im Fenster mit echten Zeigerereignissen (`Input.dispatchMouseEvent`) einen Strich ziehen,
    //       „Done“ klicken; Datei im Anhangordner (`.svg`, trägt `<metadata id="drawpad">`) UND `![[…]]` in der Notiz lesen; ohne Strich nichts angelegt.
    //   B2  neue Skizze, einen Strich, „Discard“ bestätigen: Datei nicht mehr vorhanden (Papierkorb), Link aus der Notiz entfernt.
    //   C1  Notiz mit `![[<Skizze>.svg]]` in der Lesesicht: Knopf an der Einbettung, `getBoundingClientRect` ≥ 44 × 44, `aria-label` nicht leer.
    //   C2  `app.workspace.trigger("file-menu", menu, file, "file-explorer")` mit einem `Menu`: Eintrag „Continue in DrawPad“ vorhanden.
    //   C3  Befehl „Continue sketch …“: die Dateiwahl öffnet sich und listet nur `.svg`.
    //   D1  `messeErreichbarkeit` (`pflichtpunkte.ts`) auf die Leiste des Fensters; D2: erste Zeile des Einstellungs-Tabs ist die Hilfe-Zeile.
    for (const p of PUNKTE) if (!bilanz.eintraege().some((e) => e.name === p)) unmeasured(p, NACH_KIT_MERGE);
  } finally {
    cdp.close();
  }

  for (const w of warnungen) console.log(`  ⚠ ${w}`);
  bilanz.abschluss();
}

runDriver(main);

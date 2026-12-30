/**
 * GUI-Smoke — fährt die Prüfpunkte aus docs/SMOKE.md gegen ein LAUFENDES Obsidian (CORE-TEST-02 b).
 *
 * STAND (Welle 50): Punkte gegen die echte App. Gezeichnet wird mit echten Zeigerereignissen
 * (`Input.dispatchMouseEvent` für Maus und Stift, `Input.dispatchTouchEvent` für den Finger, siehe `scripts/sketch-input.ts`), die Anker stammen aus den vendorten Quellen (`okit-sketch-*`, `okit-drawpad-embed-btn`).
 * Grenze: das Dateimenü (C2) wird mit einer Menü-Attrappe ausgelöst, nicht mit einem Rechtsklick; Stift und Finger sind von CDP erzeugt, nicht von einem Gerät:
 * Apple Pencil, Handballen, Scribble und die WebView des iPads bleiben ungemessen.
 *
 * Soll-Liste (Spec § 4.4, § 5, § 6):
 *   A1 Plugin aktiv · A2 API `version: 1` und `requestSketch` · A3 Befehle „Neue Skizze“, „Skizze weiterzeichnen …“, „Ausgewählte Skizze weiterzeichnen“
 *   B1 Neue Skizze legt Datei UND Link an (erst beim ersten Speichern; ohne Striche nichts) · B2 Verwerfen entfernt Datei und Link
 *   B3 Der Link geht an die gemerkte Stelle, auch wenn beim Speichern der Lesemodus oder eine andere Notiz offen ist
 *   C1 Weiterzeichnen-Knopf an der Einbettung, mindestens 44 px, mit `aria-label` · C2 Dateimenü „In DrawPad weiterzeichnen“ · C3 Befehl „Skizze weiterzeichnen …“
 *   C4 Der Knopf sitzt innerhalb der Einbettung (unten links im Bild, seit 0.1.2), in Lesesicht UND Live-Vorschau
 *   E1 Stift (`pointerType: pen`) zeichnet, der Druck landet in der Datei, das Gerät merkt sich den Stift · E2 der Finger zeichnet vor dem ersten Stift, danach verschiebt er nur
 *   D1 Verdeckungsprobe der Leiste (`messeErreichbarkeit` der Brücke) · D2 Einstellungen: Hilfe-Zeile zuerst
 *   L1 nummerierte Zeilen neben einer Skizze · U1 Update von der Vorversion. U1 braucht `--vorher <Ordner>` mit `main.js`, `manifest.json` und `styles.css` des letzten Release
 *   (Release-Dateien laden); ohne den Schalter ist U1 übersprungen und L1 hat keine Gegenprobe an der Vorversion.
 *
 * ## Zweitinstanz (eigenes Profil, eigener Port — NICHT die reguläre Instanz 9222 anfassen; `--port` ist Pflicht)
 *
 * Ports der Linie drawpad in Welle 45: 9932 bis 9934. Obsidian 1.15.1 wird ausdrücklich gewählt, nie die Standardwahl (seit Dach `c0f3493`
 * bricht sie mit Exit 2 ab, wenn im Profil nur die Beta 1.16.0 liegt): `ASAR` für `messlauf.sh`, `PILOT_ASAR` für TS-Messskripte.
 *
 * Lauf: `tools/obsidian-cdp/messlauf.sh` (Dach, README § Messlauf in einem Aufruf) baut das Plugin, stellt den Staging-Vault her, startet die Zweitinstanz (Lock davor, mit `export`) und räumt auf.
 * `REPO` ist der Ordner des Plugins unter obsidian-plugins (im Hauptcheckout `drawpad`, in einem Arbeitsbaum dessen Ordnername), `VAULT=drawpad` der Name des Staging-Vaults:
 *
 *   export REPO=drawpad VAULT=drawpad PORT=9932 STAGING_VAULTS_DIR=<Staging-Wurzel> \
 *     ASAR="$HOME/.cache/obsidian-plugins-planung/2026-12-05-w42/obsidian-1.15.1.asar" \
 *     PILOT_ASAR="$HOME/.cache/obsidian-plugins-planung/2026-12-05-w42/obsidian-1.15.1.asar" \
 *     && python3 ~/.claude/hooks/obsidian-cdp-lock.py acquire --label drawpad --intent "GUI-Smoke" --exclusive focus --port 9932 --ttl 700 --warten 540 \
 *     && ../../tools/obsidian-cdp/messlauf.sh
 *
 * Der erste Lauf nach dem Anlegen eines Profils ist ein Aufwärmlauf und zählt nicht. Ein frisches Profil fragt „Trust author?“ und startet im
 * Restricted Mode — `bereiteInstanzVor` bestätigt den Dialog und hebt den Modus auf, bevor etwas gemessen wird.
 *
 * Bilanz: `createBilanz` mit Soll-Liste `PUNKTE` als Nenner (CORE-TEST-19). Exit 1 bei Rot ODER „nichts gemessen“, Exit 2 bei Abbruch.
 * Typen: `tsconfig.scripts.json` (im `gate` über `npm run typecheck:scripts`).
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cwd } from "node:process";

import { createBilanz, parseArgs, runDriver } from "../../../tools/obsidian-cdp/bilanz.js";
import { attachTo, bereiteInstanzVor, clickReal, pollUntil, requireVisible, schliesseEinstellungen } from "../../../tools/obsidian-cdp/cdp.js";
import { buildVault, requireEigenerBuild, stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";
import { messeErreichbarkeit } from "../../../tools/obsidian-cdp/pflichtpunkte.js";
import { capture } from "../../../tools/obsidian-cdp/shot.js";
import { lehneLaunchAb } from "../../../tools/obsidian-cdp/zweitinstanz.js";
import { bogen, oeffneNotiz, svgDateien, warteAufFenster, warteBisZu, wischeFinger, zeichne, zeichneStift } from "./sketch-input.js";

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
  "D1 Leiste im Vollbild-Fenster erreichbar",
  "D2 Einstellungen: Hilfe-Zeile zuerst",
  "C4 Knopf liegt im Bild der Einbettung (Lesesicht und Live-Vorschau)",
  "E1 Stift zeichnet mit Druck (CDP, kein Gerät)",
  "E2 Finger zeichnet vor dem ersten Stift, danach verschiebt er (CDP, kein Gerät)",
  "D3 Einstellungen: Mindestabstand ist ein Zahlenfeld, ein Wert außerhalb der Grenzen ändert nichts",
  "E3 Stift mit nur einem Druckwert: die Einstellungen sagen es (CDP, kein Gerät)",
  "D4 Skizzen-Ordner: leer legt im Anhangordner ab, gesetzt im genannten Ordner",
  "L1 Neben nummerierten Zeilen: Einsetzen und Verwerfen einer Skizze lassen die Zahlen stehen",
  "U1 Update: Skizze und Einstellungen der Vorversion bleiben, Weiterzeichnen ergänzt nur",
  "B3 Der Link geht an die gemerkte Stelle, auch wenn beim Speichern der Lesemodus oder eine andere Notiz offen ist",
] as const;

const [, , , P_B1, P_B2, P_C1, P_C2, P_C3, P_D1, P_D2, P_C4, P_E1, P_E2, P_D3, P_E3, P_D4, P_L1, P_U1, P_B3] = PUNKTE;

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
    // `listCommands()` führt die Prüfung der Editor-Befehle aus und lässt „Ausgewählte Skizze weiterzeichnen“ weg, solange der Cursor auf keinem Skizzen-Link steht; `commands.commands` ist die Registratur.
    const befehle = await cdp.evaluate<string[]>(`return Object.values(app.commands.commands).filter((c) => c.id.startsWith(${q(`${PLUGIN_ID}:`)})).map((c) => c.name);`);
    const hat = (muster: RegExp): boolean => befehle.some((n) => muster.test(n));
    const alleDrei = hat(/new sketch/i) && hat(/continue sketch/i) && hat(/continue selected sketch/i);
    record("A3 Befehle Neue Skizze, Skizze weiterzeichnen …, Ausgewählte Skizze weiterzeichnen", alleDrei, `Befehle: ${q(befehle)}`);

    // --- B · Ablage ------------------------------------------------------------------
    console.log("B · Ablage");
    const NOTIZ = "Sketch note";
    const ORIGINAL = "# Sketch note\n\nA plain note for the smoke run. The driver inserts and removes sketch links here; the file itself stays as it is.\n";
    const lies = (): Promise<string> => cdp.evaluate<string>(`const f = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)}); return f ? await app.vault.read(f) : "";`);
    const raeumeAuf = async (): Promise<void> => {
      await cdp.evaluate(`
        for (const f of app.vault.getFiles().filter((x) => x.extension === "svg")) await app.vault.delete(f, true);
        const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
        if (n) await app.vault.modify(n, ${q(ORIGINAL)});
        return true;
      `);
    };
    const klickeKnopf = async (name: string): Promise<boolean> =>
      clickReal(cdp, `Array.from(document.querySelectorAll(".okit-sketch-toolbar button")).find((b) => b.getAttribute("aria-label") === ${q(name)} && b.getBoundingClientRect().width > 0)`);
    const strich = bogen([[0.2, 0.3], [0.35, 0.6], [0.55, 0.35], [0.75, 0.65]], 8);

    await raeumeAuf();
    const pfad = await oeffneNotiz(cdp, NOTIZ, "source");
    if (pfad === null) throw new Error(`Die Notiz „${NOTIZ}“ fehlt im Staging-Vault (Fixture, --setup).`);

    await bilanz.punkt(P_B1, async () => {
      // Ohne Striche: Fenster auf, „Done“, nichts entsteht.
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box0 = await warteAufFenster(cdp);
      if (!box0) { record(P_B1, false, "Das Skizzen-Fenster öffnete sich nicht"); return; }
      const geklickt0 = await klickeKnopf("Done");
      const zu0 = await warteBisZu(cdp);
      const leer = { svg: await svgDateien(cdp), text: await lies() };
      const ohneStrich = geklickt0 && zu0 && leer.svg.length === 0 && leer.text === ORIGINAL;
      // Mit einem Strich: Datei und Link entstehen.
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) { record(P_B1, false, "Das Skizzen-Fenster öffnete sich beim zweiten Mal nicht"); return; }
      await zeichne(cdp, box, strich);
      await klickeKnopf("Done");
      await warteBisZu(cdp);
      const danach = await pollUntil<{ svg: string[]; text: string }>(cdp, `
        const svg = app.vault.getFiles().filter((f) => f.extension === "svg").map((f) => f.path);
        const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
        const text = n ? await app.vault.read(n) : "";
        if (svg.length === 0 || !text.includes("![[")) return null;
        return { svg, text };
      `, 8000, 300);
      let metadaten = false;
      let verlinkt = false;
      if (danach && danach.svg[0] !== undefined) {
        const datei = danach.svg[0];
        metadaten = (await cdp.evaluate<boolean>(`const f = app.vault.getAbstractFileByPath(${q(datei)}); const t = f ? await app.vault.read(f) : ""; return t.includes('<metadata id="drawpad">') && t.includes('"format":"drawpad/1"');`));
        const name = datei.split("/").pop() ?? datei;
        verlinkt = danach.text.includes(`![[${name}`) || danach.text.includes(`](${encodeURI(datei)})`) || danach.text.includes(datei);
      }
      record(P_B1, ohneStrich && danach !== null && metadaten && verlinkt,
        `ohne Strich: Knopf=${geklickt0}, zu=${zu0}, Dateien=${leer.svg.length}, Notiz unverändert=${leer.text === ORIGINAL}; mit Strich: ${danach ? q(danach.svg) : "keine Datei"}, Metadaten=${metadaten}, Link=${verlinkt}`);
    });

    // --- C · Einbettung, Dateimenü, Befehl ------------------------------------------------
    console.log("C · Einbettung, Dateimenü, Befehl");
    await bilanz.punkt(P_C1, async () => {
      await oeffneNotiz(cdp, NOTIZ, "preview");
      const knopf = await pollUntil<{ w: number; h: number; label: string; tag: string }>(cdp, `
        // Die Quelltext-Ansicht des Blatts trägt ihre eigenen Einbettungen (Widgets) und bleibt im DOM: der erste SICHTBARE Knopf zählt.
        const b = Array.from(document.querySelectorAll(".internal-embed .okit-drawpad-embed-btn")).find((x) => x.getBoundingClientRect().width > 0);
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { w: r.width, h: r.height, label: b.getAttribute("aria-label") ?? "", tag: b.tagName };
      `, 12_000, 300);
      if (!knopf) {
        const diag = await cdp.evaluate<string>(`
          const embeds = Array.from(document.querySelectorAll(".internal-embed")).map((e) => e.outerHTML.slice(0, 300));
          const svg = app.vault.getFiles().find((f) => f.extension === "svg");
          const head = svg ? (await app.vault.cachedRead(svg)).slice(0, 2048) : "";
          return JSON.stringify({ embeds, svg: svg ? svg.path : null, metaIn2048: head.includes('<metadata id="drawpad">'), formatIn2048: head.includes('"format":"drawpad/1"'), mtime: svg ? svg.stat.mtime : null });
        `);
        record(P_C1, false, `Kein Knopf an der Einbettung gefunden (Lesesicht, 12 s): ${diag}`);
        return;
      }
      record(P_C1, knopf.w >= 44 && knopf.h >= 44 && knopf.label.trim() !== "", `${knopf.tag} ${Math.round(knopf.w * 10) / 10} × ${Math.round(knopf.h * 10) / 10} px, aria-label=${q(knopf.label)}`);
    });

    await bilanz.punkt(P_C2, async () => {
      const titel = await cdp.evaluate<string[]>(`
        const f = app.vault.getFiles().find((x) => x.extension === "svg");
        if (!f) return [];
        const titles = [];
        const item = { setTitle(t) { titles.push(t); return item; }, setIcon() { return item; }, onClick() { return item; }, setSection() { return item; }, setChecked() { return item; }, setDisabled() { return item; }, setIsLabel() { return item; } };
        const menu = { addItem(cb) { cb(item); return menu; }, addSeparator() { return menu; }, setUseNativeMenu() { return menu; } };
        app.workspace.trigger("file-menu", menu, f, "file-explorer");
        return titles;
      `);
      record(P_C2, titel.some((t) => /continue in drawpad/i.test(t)), `Einträge: ${q(titel)} (Menü-Attrappe mit addItem; echtes Rechtsklick-Menü nicht gefahren)`);
    });

    await bilanz.punkt(P_C3, async () => {
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:continue-sketch"); return true;`);
      const liste = await pollUntil<string[]>(cdp, `
        const items = Array.from(document.querySelectorAll(".prompt .suggestion-item"));
        if (items.length === 0) return null;
        return items.map((i) => (i.textContent ?? "").trim());
      `, 8000, 250);
      await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await new Promise((r) => setTimeout(r, 400));
      if (!liste) { record(P_C3, false, "Die Dateiwahl öffnete sich nicht"); return; }
      record(P_C3, liste.length > 0 && liste.every((n) => /\.svg$/i.test(n)), `Einträge: ${q(liste)}`);
    });

    await bilanz.punkt(P_C4, async () => {
      const messe = `
        const e = Array.from(document.querySelectorAll(".internal-embed")).find((x) => x.querySelector(".okit-drawpad-embed-btn") && x.getBoundingClientRect().width > 0);
        if (!e) return null;
        const b = e.querySelector(".okit-drawpad-embed-btn").getBoundingClientRect();
        const r = e.getBoundingClientRect();
        const img = e.querySelector("img");
        const ir = img ? img.getBoundingClientRect() : r;
        const in_ = (o, i) => b.top >= o.top - 1 && b.bottom <= o.bottom + 1 && b.left >= o.left - 1 && b.right <= o.right + 1;
        return { tag: e.tagName, ueberDemBild: in_(ir, b), imEmbed: in_(r, b), btnTop: Math.round(b.top - ir.top), btnBottomUeberBild: Math.round(b.bottom - ir.bottom) };
      `;
      // Echter Klick: ein Obsidian-Griff (.edit-block-button, .image-resize-corner) über dem Knopf ließe ihn sichtbar, aber nicht treffbar.
      const klickOeffnet = async (): Promise<boolean> => {
        const traf = await clickReal(cdp, `Array.from(document.querySelectorAll(".internal-embed .okit-drawpad-embed-btn")).find((x) => x.getBoundingClientRect().width > 0)`);
        const offen = traf && Boolean(await warteAufFenster(cdp));
        if (offen) { await klickeKnopf("Done"); await warteBisZu(cdp); }
        return offen;
      };
      await oeffneNotiz(cdp, NOTIZ, "preview");
      const lese = await pollUntil<{ tag: string; ueberDemBild: boolean; imEmbed: boolean; btnTop: number; btnBottomUeberBild: number }>(cdp, messe, 8000, 300);
      const leseKlick = lese ? await klickOeffnet() : false;
      await oeffneNotiz(cdp, NOTIZ, "source");
      const live = await pollUntil<{ tag: string; ueberDemBild: boolean; imEmbed: boolean; btnTop: number; btnBottomUeberBild: number }>(cdp, messe, 8000, 300);
      const liveKlick = live ? await klickOeffnet() : false;
      if (!lese || !live) { record(P_C4, false, `Kein sichtbarer Knopf: Lesesicht=${q(lese)}, Live-Vorschau=${q(live)}`); return; }
      record(P_C4, lese.ueberDemBild && live.ueberDemBild && leseKlick && liveKlick, `Echter Klick öffnet: Lesesicht=${leseKlick}, Live-Vorschau=${liveKlick}. Lesesicht ${lese.tag}: im Bild=${lese.ueberDemBild} (Knopf-Oberkante ${lese.btnTop} px unter der Bild-Oberkante, Unterkante ${lese.btnBottomUeberBild} px unter der Bild-Unterkante); Live-Vorschau ${live.tag}: im Bild=${live.ueberDemBild} (${live.btnTop} / ${live.btnBottomUeberBild} px)`);
    });

    // B2 nach C: eine zweite Skizze, einen Strich, bis der Zwischenspeicher die Datei angelegt hat, dann Verwerfen.
    await bilanz.punkt(P_B2, async () => {
      const vorher = await svgDateien(cdp);
      const textVorher = await lies();
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) { record(P_B2, false, "Das Skizzen-Fenster öffnete sich nicht"); return; }
      await zeichne(cdp, box, bogen([[0.25, 0.7], [0.5, 0.3], [0.8, 0.7]], 8));
      const angelegt = await pollUntil<string[]>(cdp, `
        const svg = app.vault.getFiles().filter((f) => f.extension === "svg").map((f) => f.path).sort();
        return svg.length > ${vorher.length} ? svg : null;
      `, 16_000, 500);
      // Der Link steht erst im Editor, die Datei folgt mit Obsidians Speicher-Verzögerung: ohne das Warten bliebe der Punkt auch dann grün, wenn Verwerfen den Link stehen lässt (Gegenprobe 2026-12-11).
      const linkDa = await pollUntil<boolean>(cdp, `
        const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
        return n && (await app.vault.read(n)) !== ${q(textVorher)} ? true : null;
      `, 8000, 300);
      await klickeKnopf("Discard");
      // Der Bestätigen-Knopf ist der letzte im Button-Container des Dialogs (Abbrechen links, Bestätigen rechts, UI-STANDARD §2); seine Klasse hängt von der Obsidian-Version ab.
      const bestaetigen = `Array.from(document.querySelectorAll(".modal-container .modal-button-container")).pop()?.querySelector("button:last-child")`;
      const dialog = await pollUntil<boolean>(cdp, `return Boolean(${bestaetigen});`, 5000, 200);
      if (dialog) await clickReal(cdp, bestaetigen);
      const zu = await warteBisZu(cdp);
      await new Promise((r) => setTimeout(r, 3500));
      const nachher = await svgDateien(cdp);
      const textNachher = await lies();
      const dateiWeg = nachher.length === vorher.length && JSON.stringify(nachher) === JSON.stringify(vorher);
      record(P_B2, angelegt !== null && Boolean(linkDa) && Boolean(dialog) && zu && dateiWeg && textNachher === textVorher,
        `Datei nach Zwischenspeichern: ${angelegt ? "da" : "nie angelegt"}, Link zwischendurch=${Boolean(linkDa)}, Bestätigung=${Boolean(dialog)}, Fenster zu=${zu}, Dateien vorher/nachher=${q(vorher)}/${q(nachher)}, Notiz wie vorher=${textNachher === textVorher}`);
    });

    // B3: Skizze an Zeile 2 beginnen, dann wechselt das Blatt darunter (Lesemodus bzw. andere Notiz), erst danach wird gespeichert.
    await bilanz.punkt(P_B3, async () => {
      const ANDERE = "Other note";
      const ANDERER_TEXT = "# Other note\n\nThis note must stay as it is.\n";
      const faelle: { name: string; wechsel: () => Promise<unknown> }[] = [
        { name: "Lesemodus", wechsel: () => oeffneNotiz(cdp, NOTIZ, "preview") },
        { name: "andere Notiz", wechsel: () => oeffneNotiz(cdp, ANDERE, "source") },
      ];
      const teile: string[] = [];
      let gut = true;
      await cdp.evaluate(`
        if (!app.vault.getMarkdownFiles().some((x) => x.basename === ${q(ANDERE)})) await app.vault.create(${q(ANDERE)} + ".md", ${q(ANDERER_TEXT)});
        return true;
      `);
      try {
        for (const fall of faelle) {
          await raeumeAuf();
          await oeffneNotiz(cdp, NOTIZ, "source");
          await cdp.evaluate(`const e = app.workspace.activeEditor.editor; e.setCursor({ line: 1, ch: 0 }); e.focus(); return true;`);
          await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
          const box = await warteAufFenster(cdp);
          if (!box) { gut = false; teile.push(`${fall.name}: das Fenster öffnete sich nicht`); continue; }
          await fall.wechsel();
          await zeichne(cdp, box, strich);
          await klickeKnopf("Done");
          await warteBisZu(cdp);
          const text = await pollUntil<string>(cdp, `
            const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
            const t = n ? await app.vault.read(n) : "";
            return t.includes("![[") ? t : null;
          `, 8000, 300);
          await new Promise((r) => setTimeout(r, 2500));
          const andere = await cdp.evaluate<string>(`return await app.vault.read(app.vault.getMarkdownFiles().find((x) => x.basename === ${q(ANDERE)}));`);
          const zeile = (text ?? "").split("\n")[1] ?? "";
          const amPlatz = zeile.includes("![[") && (text ?? "").startsWith("# Sketch note\n") && (text ?? "").includes("A plain note for the smoke run.");
          if (!amPlatz || andere !== ANDERER_TEXT) gut = false;
          teile.push(`${fall.name}: Link ${amPlatz ? "in Zeile 2" : text === null ? "FEHLT" : "an falscher Stelle"}, andere Notiz ${andere === ANDERER_TEXT ? "unverändert" : "GEÄNDERT"}`);
        }
        record(P_B3, gut, teile.join(" · "));
      } finally {
        await cdp.evaluate(`const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(ANDERE)}); if (n) await app.vault.delete(n, true); return true;`);
        await raeumeAuf();
      }
    });

    // --- E · Stift und Finger ---------------------------------------------------------------
    // Ein Fenster, drei Gesten: Finger (noch kein Stift gesehen: zeichnet), Stift (zeichnet, Gerät merkt ihn sich), Finger (verschiebt). Gelesen wird die gespeicherte Datei.
    console.log("E · Stift und Finger");
    const vergissStift = (): Promise<boolean> => cdp.evaluate<boolean>(`app.saveLocalStorage("drawpad-pen-seen", null); app.saveLocalStorage("drawpad-finger", null); return true;`);
    const flaeche = (): Promise<string> => cdp.evaluate<string>(`return Array.from(document.querySelectorAll(".okit-sketch-modal canvas")).map((c) => c.toDataURL()).join("|");`);
    try {
      await raeumeAuf();
      await vergissStift();
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) throw new Error("Das Skizzen-Fenster öffnete sich nicht");
      await wischeFinger(cdp, box, bogen([[0.15, 0.2], [0.3, 0.35], [0.45, 0.2]], 8));
      await zeichneStift(cdp, box, bogen([[0.2, 0.6], [0.4, 0.75], [0.6, 0.6], [0.75, 0.75]], 8));
      await new Promise((r) => setTimeout(r, 400));
      const stiftGemerkt = await cdp.evaluate<string>(`return JSON.stringify(app.loadLocalStorage("drawpad-pen-seen"));`);
      const vorWisch = await flaeche();
      await wischeFinger(cdp, box, bogen([[0.8, 0.2], [0.65, 0.35], [0.5, 0.45]], 8));
      await new Promise((r) => setTimeout(r, 400));
      const verschoben = (await flaeche()) !== vorWisch;
      await klickeKnopf("Done");
      await warteBisZu(cdp);
      const striche = await pollUntil<number[][][]>(cdp, `
        const f = app.vault.getFiles().find((x) => x.extension === "svg");
        if (!f) return null;
        const m = (await app.vault.read(f)).match(/<metadata id="drawpad">([\\s\\S]*?)<\\/metadata>/);
        return m ? JSON.parse(m[1]).strokes.map((s) => s.points) : null;
      `, 8000, 300);
      if (!striche) {
        record(P_E1, false, "Keine gespeicherte Skizze mit Metadaten");
        record(P_E2, false, "Keine gespeicherte Skizze mit Metadaten");
      } else {
        const druecke = (striche[1] ?? []).map((p) => p[2] ?? 0);
        const spanne = druecke.length > 0 ? Math.max(...druecke) - Math.min(...druecke) : 0;
        record(P_E1, striche.length >= 2 && spanne > 0.1 && stiftGemerkt !== "null" && stiftGemerkt !== "false",
          `Stift-Strich ${druecke.length} Punkte, Druckspanne ${spanne.toFixed(2)}, pen-seen=${stiftGemerkt}`);
        record(P_E2, striche.length === 2 && (striche[0]?.length ?? 0) > 3 && verschoben,
          `Striche in der Datei: ${striche.length} (erwartet 2: Finger vor dem Stift, Stift; der Finger danach keiner), erster ${striche[0]?.length ?? 0} Punkte, Fläche verschoben=${verschoben}`);
      }
    } catch (e) {
      for (const p of [P_E1, P_E2]) if (!bilanz.eintraege().some((x) => x.name === p)) record(p, false, e instanceof Error ? e.message : String(e));
    } finally {
      await vergissStift();
      await raeumeAuf();
    }

    // --- D · Leiste und Einstellungen ------------------------------------------------------
    console.log("D · Leiste und Einstellungen");
    await bilanz.punkt(P_D1, async () => {
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) { record(P_D1, false, "Das Skizzen-Fenster öffnete sich nicht"); return; }
      // Die Menü-Knöpfe der schmalen Leiste stehen im breiten Fenster ohne Fläche im DOM; sie gehören nicht zur Messung.
      const knoepfe = ".okit-sketch-toolbar button:not(.okit-sketch-compact-only)";
      const urteil = await messeErreichbarkeit(cdp, { selektoren: [knoepfe], erforderlich: [knoepfe], scrollen: false, ohneUeberlauf: "Vollbild-Fenster, die Leiste rollt nicht" });
      await klickeKnopf("Done");
      await warteBisZu(cdp);
      const geprueft = urteil.messung?.geprueft ?? 0;
      if (urteil.urteil === "nichts-gemessen") unmeasured(P_D1, urteil.detail);
      else record(P_D1, urteil.urteil === "gruen" && geprueft >= 6, urteil.detail);
    });

    await bilanz.punkt(P_D2, async () => {
      await cdp.evaluate(`app.setting.open(); await new Promise((r) => setTimeout(r, 500)); app.setting.openTabById(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 1200)); return true;`);
      const alsModal = await cdp.evaluate<boolean>(`return Boolean(document.querySelector(".modal.mod-settings"));`);
      const fenster = alsModal ? cdp : await attachTo("settings", port, REPO_NAME);
      if (!fenster) { record(P_D2, false, "Kein Einstellungen-Fenster gefunden"); return; }
      try {
        const zeilen = await fenster.evaluate<string[]>(`
          const root = document.querySelector(".vertical-tab-content") ?? document;
          return Array.from(root.querySelectorAll(".setting-item")).slice(0, 6).map((i) => (i.querySelector(".setting-item-name")?.textContent ?? "").trim());
        `);
        record(P_D2, zeilen.length > 4 && /^help$/i.test(zeilen[0] ?? ""), `erste Zeilen: ${q(zeilen)}`);
      } finally {
        if (!alsModal) { await fenster.evaluate("window.close(); return true;").catch(() => undefined); fenster.close(); }
        await schliesseEinstellungen(cdp).catch(() => undefined);
      }
    });

    await bilanz.punkt(P_D3, async () => {
      await cdp.evaluate(`app.setting.open(); await new Promise((r) => setTimeout(r, 500)); app.setting.openTabById(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 1200)); return true;`);
      const alsModal = await cdp.evaluate<boolean>(`return Boolean(document.querySelector(".modal.mod-settings"));`);
      const fenster = alsModal ? cdp : await attachTo("settings", port, REPO_NAME);
      if (!fenster) { record(P_D3, false, "Kein Einstellungen-Fenster gefunden"); return; }
      const gespeichert = (): Promise<number> => cdp.evaluate<number>(`return (await app.plugins.plugins[${q(PLUGIN_ID)}].loadData() ?? {}).minDistance ?? 0.5;`);
      const gib = async (wert: string): Promise<void> => {
        await fenster.evaluate(`const i = document.querySelector("input[data-drawpad-smoke]"); i.focus(); i.select(); return true;`);
        await fenster.send("Input.insertText", { text: wert });
        await fenster.evaluate(`const i = document.querySelector("input[data-drawpad-smoke]"); i.dispatchEvent(new Event("change", { bubbles: true })); i.blur(); await new Promise((r) => setTimeout(r, 500)); return true;`);
      };
      try {
        const feld = await fenster.evaluate<{ gefunden: boolean; typ: string; min: string; max: string; schieberImBereich: number }>(`
          const root = document.querySelector(".vertical-tab-content") ?? document;
          const pen = Array.from(root.querySelectorAll(".setting-item")).find((i) => /^pen$/i.test((i.querySelector(".setting-item-name")?.textContent ?? "").trim()));
          if (pen) { (pen.querySelector(".setting-item-info") ?? pen).click(); await new Promise((r) => setTimeout(r, 1000)); }
          const zeile = Array.from(document.querySelectorAll(".setting-item")).find((i) => (i.querySelector(".setting-item-name")?.textContent ?? "").trim() === "Minimum point distance");
          const input = zeile?.querySelector("input");
          input?.setAttribute("data-drawpad-smoke", "1");
          return { gefunden: Boolean(input), typ: input?.type ?? "", min: input?.min ?? "", max: input?.max ?? "", schieberImBereich: document.querySelectorAll(".vertical-tab-content input[type=range]").length };
        `);
        if (!feld.gefunden) { record(P_D3, false, `Zeile nicht gefunden: ${q(feld)}`); return; }
        await gib("1.3");
        const nachGueltig = await gespeichert();
        // Bild VOR der Eingabe außerhalb der Grenzen: es zeigt das Feld mit einem gültigen Wert.
        const bilder = parseArgs(process.argv.slice(2)).value("bilder");
        if (bilder) { mkdirSync(bilder, { recursive: true }); writeFileSync(join(bilder, "drawpad-einstellungen-stift.png"), await capture(fenster, undefined, 1, { sichtbarPruefen: false })); }
        await gib("9");
        const nachZuGross = await gespeichert();
        record(P_D3, feld.typ === "number" && feld.min === "0" && feld.max === "4" && nachGueltig === 1.3 && nachZuGross === 1.3,
          `Feld ${q(feld)} · nach 1.3 gespeichert ${nachGueltig} · nach 9 gespeichert ${nachZuGross}`);
      } finally {
        await gib("0.5").catch(() => undefined);
        if (!alsModal) { await fenster.evaluate("window.close(); return true;").catch(() => undefined); fenster.close(); }
        await schliesseEinstellungen(cdp).catch(() => undefined);
      }
    });

    // --- Welle 50 · fester Druckwert und Skizzen-Ordner -------------------------------------
    console.log("F · Fester Druck und Skizzen-Ordner");
    const bilderOrdner = parseArgs(process.argv.slice(2)).value("bilder");
    const druckHinweise = async (bildName: string | null): Promise<string[]> => {
      await cdp.evaluate(`app.setting.open(); await new Promise((r) => setTimeout(r, 500)); app.setting.openTabById(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 1200)); return true;`);
      const alsModal = await cdp.evaluate<boolean>(`return Boolean(document.querySelector(".modal.mod-settings"));`);
      const fenster = alsModal ? cdp : await attachTo("settings", port, REPO_NAME);
      if (!fenster) throw new Error("Kein Einstellungen-Fenster gefunden");
      try {
        const texte = await fenster.evaluate<string[]>(`
          const root = document.querySelector(".vertical-tab-content") ?? document;
          const pen = Array.from(root.querySelectorAll(".setting-item")).find((i) => /^pen$/i.test((i.querySelector(".setting-item-name")?.textContent ?? "").trim()));
          if (pen) { (pen.querySelector(".setting-item-info") ?? pen).click(); await new Promise((r) => setTimeout(r, 1000)); }
          return ["Pressure influence", "Pressure curve"].map((n) => {
            const z = Array.from(document.querySelectorAll(".setting-item")).find((i) => (i.querySelector(".setting-item-name")?.textContent ?? "").trim() === n);
            return (z?.querySelector(".setting-item-description")?.textContent ?? "").trim();
          });
        `);
        if (bildName !== null && bilderOrdner) { mkdirSync(bilderOrdner, { recursive: true }); writeFileSync(join(bilderOrdner, bildName), await capture(fenster, undefined, 1, { sichtbarPruefen: false })); }
        return texte;
      } finally {
        if (!alsModal) { await fenster.evaluate("window.close(); return true;").catch(() => undefined); fenster.close(); }
        await schliesseEinstellungen(cdp).catch(() => undefined);
      }
    };
    const stiftFest = async (box: { x: number; y: number; width: number; height: number }, v: number): Promise<void> => {
      const at = (i: number): { x: number; y: number } => ({ x: Math.round(box.x + box.width * (0.2 + i * 0.05)), y: Math.round(box.y + box.height * v) });
      const stift = { pointerType: "pen" as const, force: 0.24 };
      await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at(0), button: "left", buttons: 1, clickCount: 1, ...stift });
      for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at(i), button: "left", buttons: 1, ...stift }); await new Promise((r) => setTimeout(r, 16)); }
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at(10), button: "left", buttons: 0, clickCount: 1, pointerType: "pen", force: 0 });
      await new Promise((r) => setTimeout(r, 150));
    };

    await bilanz.punkt(P_E3, async () => {
      await raeumeAuf();
      await cdp.evaluate(`app.saveLocalStorage("drawpad-pressure", null); app.saveLocalStorage("drawpad-pen-seen", null); return true;`);
      try {
        const ohne = await druckHinweise(null);
        await oeffneNotiz(cdp, NOTIZ, "source");
        await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
        const box = await warteAufFenster(cdp);
        if (!box) { record(P_E3, false, "Das Skizzen-Fenster öffnete sich nicht"); return; }
        for (let n = 0; n < 6; n++) await stiftFest(box, 0.2 + n * 0.11);
        await klickeKnopf("Done");
        await warteBisZu(cdp);
        const gemerkt = await cdp.evaluate<string>(`return JSON.stringify(app.loadLocalStorage("drawpad-pressure"));`);
        const mit = await druckHinweise("drawpad-druck-fest.png");
        const hat = (t: string): boolean => /only one pressure value/.test(t);
        record(P_E3, ohne.length === 2 && !ohne.some(hat) && mit.every(hat), `gemerkt ${gemerkt} · vorher Hinweis ${ohne.filter(hat).length}/2 · danach ${mit.filter(hat).length}/2: ${q(mit[0])}`);
      } finally {
        await cdp.evaluate(`app.saveLocalStorage("drawpad-pressure", null); app.saveLocalStorage("drawpad-pen-seen", null); return true;`);
        await raeumeAuf();
      }
    });

    await bilanz.punkt(P_D4, async () => {
      const anhangWar = await cdp.evaluate<string>(`const v = app.vault.getConfig("attachmentFolderPath") ?? "/"; app.vault.setConfig("attachmentFolderPath", "Attachments"); return v;`);
      const setzeOrdner = (folder: string): Promise<boolean> => cdp.evaluate<boolean>(`
        const pl = app.plugins.plugins[${q(PLUGIN_ID)}];
        await pl.saveData({ ...(await pl.loadData() ?? {}), folder: ${q(folder)} });
        await app.plugins.disablePlugin(${q(PLUGIN_ID)}); await app.plugins.enablePlugin(${q(PLUGIN_ID)});
        return true;
      `);
      const skizziere = async (folder: string): Promise<string[]> => {
        await raeumeAuf();
        await setzeOrdner(folder);
        await oeffneNotiz(cdp, NOTIZ, "source");
        await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
        const box = await warteAufFenster(cdp);
        if (!box) return [];
        await zeichne(cdp, box, strich);
        await klickeKnopf("Done");
        await warteBisZu(cdp);
        return (await pollUntil<string[]>(cdp, `const s = app.vault.getFiles().filter((f) => f.extension === "svg").map((f) => f.path); return s.length ? s : null;`, 8000, 300)) ?? [];
      };
      try {
        const leer = await skizziere("");
        const gesetzt = await skizziere("Skizzen");
        record(P_D4, leer.length === 1 && (leer[0] ?? "").startsWith("Attachments/") && gesetzt.length === 1 && (gesetzt[0] ?? "").startsWith("Skizzen/"),
          `leer → ${q(leer)} · „Skizzen“ → ${q(gesetzt)}`);
      } finally {
        await setzeOrdner("").catch(() => undefined);
        await cdp.evaluate(`app.vault.setConfig("attachmentFolderPath", ${q(anhangWar)}); return true;`);
      }
    });

    // --- Welle 50 · nummerierte Zeilen und Update von der Vorversion --------------------------
    console.log("L, U · Nummerierte Zeilen, Update von der Vorversion");
    const DATEN = "3. October Erika\n5. October meeting\n24. December off";
    /** Skizze in die Zeile über den Daten einsetzen, dann verwerfen. `null`: die Skizze stand nie in der Notiz, es wurde nichts gemessen. */
    const nebenZahlen = async (): Promise<{ eingesetzt: string; verworfen: string } | null> => {
      await raeumeAuf();
      const zeilen = (ganz: string): string => ganz.split("\n").slice(1).join("\n");
      await cdp.evaluate(`const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)}); await app.vault.modify(n, ${q(`Before \n${DATEN}`)}); await new Promise((r) => setTimeout(r, 500)); return true;`);
      await oeffneNotiz(cdp, NOTIZ, "source");
      const editorText = (): Promise<string> => cdp.evaluate<string>(`return app.workspace.activeEditor?.editor?.getValue() ?? app.workspace.getLeavesOfType("markdown")[0]?.view.editor.getValue() ?? "";`);
      await cdp.evaluate(`app.workspace.activeEditor.editor.setCursor({ line: 0, ch: 7 }); app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) return null;
      await zeichne(cdp, box, strich);
      const da = await pollUntil<boolean>(cdp, `return (app.workspace.getLeavesOfType("markdown")[0]?.view.editor.getValue() ?? "").includes("![[") ? true : null;`, 16_000, 300);
      if (!da) return null;
      const eingesetzt = zeilen(await editorText());
      await klickeKnopf("Discard");
      const bestaetigen = `Array.from(document.querySelectorAll(".modal-container .modal-button-container")).pop()?.querySelector("button:last-child")`;
      if (await pollUntil<boolean>(cdp, `return Boolean(${bestaetigen});`, 5000, 200)) await clickReal(cdp, bestaetigen);
      await warteBisZu(cdp);
      await new Promise((r) => setTimeout(r, 3500));
      const ganz = await editorText();
      if (ganz.includes("![[")) return null;
      return { eingesetzt, verworfen: zeilen(ganz) };
    };
    const pluginOrdner = join(vaultInfo.basePath, vaultInfo.configDir, "plugins", PLUGIN_ID);
    const TEILE = ["main.js", "manifest.json", "styles.css"] as const;
    const vorherOrdner = args.value("vorher");
    const spieleEin = async (ordner: string): Promise<string> => {
      await cdp.evaluate(`await app.plugins.disablePlugin(${q(PLUGIN_ID)}); return true;`);
      for (const t of TEILE) copyFileSync(join(ordner, t), join(pluginOrdner, t));
      return cdp.evaluate<string>(`await app.plugins.loadManifests(); await app.plugins.enablePlugin(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 800)); return app.plugins.plugins[${q(PLUGIN_ID)}]?.manifest.version ?? "";`);
    };
    type Alt = { version: string; datei: string; svg: string; daten: string; zahlen: { eingesetzt: string; verworfen: string } | null };
    const neueSkizze = async (): Promise<string | null> => {
      const vorher = await svgDateien(cdp);
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.commands.executeCommandById("drawpad:new-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      if (!box) return null;
      await zeichne(cdp, box, strich);
      await klickeKnopf("Done");
      await warteBisZu(cdp);
      return pollUntil<string>(cdp, `const alt = ${q(vorher)}; return app.vault.getFiles().find((f) => f.extension === "svg" && !alt.includes(f.path))?.path ?? null;`, 8000, 300);
    };
    const datenPfad = join(pluginOrdner, "data.json");
    let alt: Alt | null = null;
    let altFehler = "";
    if (vorherOrdner) {
      try {
        const version = await spieleEin(vorherOrdner);
        const zahlen = await nebenZahlen();
        await raeumeAuf();
        await cdp.evaluate(`
          const pl = app.plugins.plugins[${q(PLUGIN_ID)}];
          await pl.saveData({ ...(await pl.loadData() ?? {}), strokeWidth: 7, smoothing: 0.3, pressureInfluence: 0.25, minDistance: 1.1, paper: false, folder: "Skizzen alt" });
          await app.plugins.disablePlugin(${q(PLUGIN_ID)}); await app.plugins.enablePlugin(${q(PLUGIN_ID)}); await new Promise((r) => setTimeout(r, 800));
          return true;
        `);
        const datei = await neueSkizze();
        if (datei === null) altFehler = "die Vorversion legte keine Skizze an";
        else alt = { version, datei, svg: readFileSync(join(vaultInfo.basePath, datei), "utf8"), daten: readFileSync(datenPfad, "utf8"), zahlen };
      } catch (err) { altFehler = err instanceof Error ? err.message : String(err); }
      await spieleEin(REPO_ROOT);
    }

    await bilanz.punkt(P_U1, async () => {
      if (!vorherOrdner) { bilanz.skipped(P_U1, "ohne --vorher <Ordner> gibt es keine Vorversion"); return; }
      if (!alt) { unmeasured(P_U1, altFehler || "die Vorversion lief nicht"); return; }
      const jetzt = await cdp.evaluate<string>(`return app.plugins.plugins[${q(PLUGIN_ID)}]?.manifest.version ?? "";`);
      const nachUpdate = { svg: readFileSync(join(vaultInfo.basePath, alt.datei), "utf8") === alt.svg, daten: readFileSync(datenPfad, "utf8") === alt.daten };
      // Wirken die alten Einstellungen? Eine neue Skizze landet im alten Ordner und trägt dieselbe Strichbreite wie die der Vorversion.
      const neu = await neueSkizze();
      const lesen = (svg: string): { strokes: unknown[]; rest: string } => {
        const m = /<metadata id="drawpad">([\s\S]*?)<\/metadata>/.exec(svg);
        const d = JSON.parse(m?.[1] ?? '{"strokes":[]}') as { strokes: Record<string, unknown>[] };
        return { strokes: d.strokes, rest: q(d.strokes.map((s) => ({ ...s, points: undefined }))) };
      };
      const wirkt = neu !== null && neu.startsWith("Skizzen alt/") && lesen(readFileSync(join(vaultInfo.basePath, neu), "utf8")).rest === lesen(alt.svg).rest;
      // Weiterzeichnen: der alte Strich bleibt Punkt für Punkt, der neue kommt dazu.
      await cdp.evaluate(`
        const n = app.vault.getMarkdownFiles().find((x) => x.basename === ${q(NOTIZ)});
        await app.vault.modify(n, "![[" + ${q(alt.datei)} + "]]"); await new Promise((r) => setTimeout(r, 500)); return true;
      `);
      await oeffneNotiz(cdp, NOTIZ, "source");
      await cdp.evaluate(`app.workspace.activeEditor.editor.setCursor({ line: 0, ch: 5 }); app.commands.executeCommandById("drawpad:continue-selected-sketch"); return true;`);
      const box = await warteAufFenster(cdp);
      let weiter = "das Fenster öffnete sich nicht";
      let ergaenzt = false;
      if (box) {
        await zeichne(cdp, box, bogen([[0.25, 0.8], [0.5, 0.7], [0.8, 0.8]], 8));
        await klickeKnopf("Done");
        await warteBisZu(cdp);
        await new Promise((r) => setTimeout(r, 1500));
        const a = lesen(alt.svg).strokes, b = lesen(readFileSync(join(vaultInfo.basePath, alt.datei), "utf8")).strokes;
        ergaenzt = a.length === 1 && b.length === 2 && q(b[0]) === q(a[0]);
        weiter = `Striche ${a.length} → ${b.length}, erster gleich=${q(b[0]) === q(a[0])}`;
      }
      // Vor dem Release tragen beide Bauten noch dieselbe Nummer: verschieden müssen die geladenen Dateien sein, nicht die Versionen.
      const geladen = readFileSync(join(pluginOrdner, "main.js"));
      const andererBau = !geladen.equals(readFileSync(join(vorherOrdner, "main.js"))) && geladen.equals(readFileSync(join(REPO_ROOT, "main.js")));
      record(P_U1, andererBau && nachUpdate.svg && nachUpdate.daten && wirkt && ergaenzt,
        `${alt.version} → ${jetzt}, anderer Bau geladen=${andererBau}: Skizze bytegleich=${nachUpdate.svg}, data.json bytegleich=${nachUpdate.daten}, Einstellungen wirken=${wirkt} (${q(neu)}), Weiterzeichnen: ${weiter}`);
    });

    await bilanz.punkt(P_L1, async () => {
      const neu = await nebenZahlen();
      if (!neu) { unmeasured(P_L1, "die Skizze stand nie in der Notiz oder blieb nach dem Verwerfen stehen"); return; }
      const heil = neu.eingesetzt === DATEN && neu.verworfen === DATEN;
      const vorher = !vorherOrdner ? "ohne Vorversion" : alt?.zahlen ? `Vorversion ${alt.version}: eingesetzt ${q(alt.zahlen.eingesetzt)}, verworfen ${q(alt.zahlen.verworfen)}` : "Vorversion nicht gemessen";
      if (heil && alt?.zahlen && alt.zahlen.eingesetzt === DATEN && alt.zahlen.verworfen === DATEN) { unmeasured(P_L1, `auch die Vorversion ließ die Zahlen stehen, der Aufbau löst den Fehler nicht aus (${vorher})`); return; }
      record(P_L1, heil, `eingesetzt ${q(neu.eingesetzt)}, verworfen ${q(neu.verworfen)} · ${vorher}`);
    });
    await cdp.evaluate(`const pl = app.plugins.plugins[${q(PLUGIN_ID)}]; await pl.saveData({}); await app.plugins.disablePlugin(${q(PLUGIN_ID)}); await app.plugins.enablePlugin(${q(PLUGIN_ID)}); return true;`);

    await raeumeAuf();
    await cdp.evaluate(`app.workspace.detachLeavesOfType("markdown"); return true;`).catch(() => undefined);
    for (const p of PUNKTE) if (!bilanz.eintraege().some((e) => e.name === p)) unmeasured(p, "nicht erreicht");
  } finally {
    cdp.close();
  }

  for (const w of warnungen) console.log(`  ⚠ ${w}`);
  bilanz.abschluss();
}

runDriver(main);

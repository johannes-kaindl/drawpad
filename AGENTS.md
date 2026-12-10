# AGENTS.md

Orientierung für KI-Agenten (Claude Code, Codex, …) und Mitwirkende an diesem Repository. Workspace-weite Standards (comply-or-explain): siehe [`../../workspace/_docs/CONVENTIONS.md`](../../workspace/_docs/CONVENTIONS.md) (maintainer-lokal, nicht Teil dieses Repos — ignorieren, falls im Klon nicht vorhanden).

**Stand 2026-12-10 (Welle 45, Linie drawpad):** Plugin-Hülle steht (Manifest, Build, Gate, Release-Infrastruktur, GUI-Smoke-Gerüst, README). Die App `drawpad` liegt in `obsidian-kit` (`src/apps/drawpad/`) und wird nach dem Kit-Merge vendort; bis dahin sind `build`, `typecheck` und `wiring.test.ts` rot (der Import `./vendor/kit-app/drawpad` fehlt). Das Design ist von Johannes freigegeben und liegt im Coding-Cockpit (`25_Coding/drawpad/`).

## Project character

**Projekt:** `drawpad` — Obsidian-Plugin (im Bau): freie Skizzen und kurze handschriftliche Notizen mit dem Stift (Apple Pencil am iPad), als SVG-Datei im Vault abgelegt. Die Zeichenfläche selbst ist ein Baustein im `obsidian-kit`; DrawPad ist ihr erster Wirt. Autor: Johannes Kaindl.

## Architecture principles

- **Die Zeichenfläche gehört dem Kit, nicht dem Plugin.** DrawPad besitzt die Stift-Einstellungen, die Ablage von Skizzen und die Plugin-API v1 (`requestSketch`). Es erkennt keine Handschrift, erzeugt keine Bilder und schreibt keine Notizen anderer Plugins. Abnehmer rufen den Kit-Aufruf und laufen auch ohne DrawPad.
- **Das SVG ist die Quelle.** Die Rohpunkte stehen als Metadaten im SVG; es gibt keine zweite Datei daneben.

Einzelheiten und Begründungen: Spec, Abschnitte 3 bis 6.

## Commands

```bash
npm run dev            # esbuild Watch-Build
npm run build          # Typecheck + Produktions-Bundle (braucht den Vendor-Ordner der App)
npm test               # Wächter (absolute Pfade, NUL-Bytes) + vitest run (nur Verdrahtung; die Fachtests laufen in obsidian-kit)
npm run styles         # styles.css aus den vendorten CSS-Konstanten erzeugen
npm run lint           # Inline-Disable-Wächter + eslint src (Store-Vorschau, 0 Warnungen)
npm run gate           # lint + typecheck + typecheck:test + typecheck:scripts + test + check:pure + check:bundle
npm run smoke:gui      # GUI-Smoke gegen eine Zweitinstanz (Rezept im Kopf von scripts/gui-smoke.ts; fährt erst nach dem Kit-Merge)
npm run deploy         # Build + Kopie nach $OBSIDIAN_PLUGIN_DIR (muss gesetzt sein)
npm run release        # Release-Skript im Dach (nur auf Zuruf der Release-Linie)
sh tools/sync-kit.sh   # Kit-Vendoring über das Dach-Werkzeug (Konfiguration: tools/kit-sync.json)
```

## Conventions

- Markdown-Dateien: ein Absatz je Zeile (Johannes' Regel seit 2026-09-19).
- **Der Code liegt in obsidian-kit, nicht hier** (Entscheidung Johannes 2026-12-02: Plugins vendoren nur): App `src/apps/drawpad/` (`mountDrawpad(plugin)`, `DRAWPAD_CSS`, Texte DE und EN), vendort über `tools/kit-sync.json` nach `src/vendor/kit-app/drawpad/`. Hier bleiben `src/main.ts` (ruft `mountDrawpad`, die App hängt die Plugin-API v1 an `plugin.api`), Manifest, `styles.css` (`npm run styles` nach jedem Vendoring, `tests/wiring.test.ts` prüft), Doku, Fixture-Vault und GUI-Smoke. Eine Änderung am Verhalten braucht Kit-Branch, Kit-Tag und Neu-Vendoring; vendorte Dateien nie von Hand ändern. Vorlage ist `yijing-oracle` (Hülle) und `pseudonymizer` (App mit Plugin-API).
- **Nach dem Kit-Merge (Reihenfolge):** (1) `tools/kit-sync.json`: Refs auf die Tags heben, die die App tragen (heute 0.145.0 und 0.120.0, ohne App). (2) `sh tools/sync-kit.sh`; meldet das Werkzeug „Hülle“, trägt man die genannten Module in die Ziele ein (Kit-Module nach `src/vendor/kit` und `src/vendor/kit-obsidian`, Unterordner der App als eigene Ziele wie bei `yijing-oracle`), bis `--check` grün ist. (3) `scripts/build-styles.mjs`: `SOURCES` um jede `*_CSS`-Konstante der gezeichneten Bausteine ergänzen, `npm run styles`. (4) `scripts/check-pure.mjs`: `ROOTS` an die echten Ordner der App anpassen. (5) `npm run gate`. (6) GUI-Smoke fahren (`docs/SMOKE.md`), Bilder aufnehmen (Skill `readme-shots`), dann Release durch die Release-Linie.
- **Release-Infrastruktur:** Skripte laufen zentral im Dach (`../tools/release/`), `release.yml` und die Wächter sind byte-gleich zu `tools/release-template/` bzw. `_docs/templates/scripts/`. Vor dem ersten Release: Eintrag `obsidian-plugins/drawpad: obsidian-plugin` in `readme-spec.json` (Repo `_docs`), GitHub-Remote `johannes-kaindl/drawpad` anlegen (privat), `git remote add github …`, Hero-Bild und Bilder nach `docs/images/` (die README trägt bis dahin einen Platzhalter-Abschnitt „Images“ ohne Bildlinks).
- Der Ordner `src/vendor` bleibt im Lint (wie bei `yijing-oracle`): der Store scannt den GitHub-Stand samt Vendor-Code.

## Gotchas

- **Bis zum Kit-Merge ist das Gate absichtlich nicht grün:** `tsc` und `wiring.test.ts` finden `./vendor/kit-app/drawpad` nicht. Grün sind `npm run lint` (ohne Vendor-Ordner nur die Hülle), `npm run typecheck:scripts`, die Wächter und `check:pure`.
- **`scripts/gui-smoke.ts` ist ein Gerüst.** Die Prüfpunkte stehen als Liste (`PUNKTE`), die Messung ist erst nach dem Kit-Merge gegen die echte App zu schreiben; ein nicht gemessener Punkt zählt als „nichts gemessen“ (Exit 1). Ports der Linie: 9932 bis 9934; Obsidian 1.15.1 ausdrücklich über `ASAR` bzw. `PILOT_ASAR` (siehe Kopf des Treibers).

- **Am iPad liefert der Apple Pencil nur einen schmalen Druckbereich, und der erste Punkt eines Strichs hat Druck 0.** Gemessen im Prototyp-Lauf vom 2026-11-28 (Druck 0 bis 0,24); die Normierung steht in der Spec, Abschnitt 4.2.

## Context index

- Für Kit-Vendoring und Tag-Stände: `../tools/kit-sync/README.md` im Dach; Release und Store: `../.claude/rules/release-und-store.md`.

- Vor jeder Arbeit am Plugin die freigegebene Spec: `$CODING_COCKPIT_VAULT/25_Coding/drawpad/_SDD/2026-11-30-stift-design.md` (Cockpit, nicht im Repo).
- Für Messwerte und Bediengefühl des Wegwerf-Prototyps: `../stift-prototyp/` im Dach (lokales Git, nicht veröffentlicht) und die Task „Idee — Handschrift und Zeichnen mit dem Apple Pencil am iPad als eigenes Plugin“ im Dach-Cockpit.

## Memory

Projekt-Memory unter `~/.claude/projects/<slug>/memory/`.

## Abweichungen von der Leitkonvention

Keine bekannt.

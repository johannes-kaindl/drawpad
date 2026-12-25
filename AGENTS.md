# AGENTS.md

Orientierung für KI-Agenten (Claude Code, Codex, …) und Mitwirkende an diesem Repository. Workspace-weite Standards (comply-or-explain): siehe [`../../../workspace/_docs/CONVENTIONS.md`](../../../workspace/_docs/CONVENTIONS.md) (maintainer-lokal, nicht Teil dieses Repos — ignorieren, falls im Klon nicht vorhanden).

**Stand 2026-12-13 (Welle 47):** Version 0.1.0 ist veröffentlicht (Tag `0.1.0`, Forgejo und GitHub, mit `obsidian-kit` 0.147.1 und code-kit 0.121.0) und im Community-Store („Passed · Excellent“, gemessen am 2026-12-12); die zweite iPad-Messung lief am 2026-12-11. Auf dem Zweig `feat/w47-rel-a` sind `obsidian-kit` 0.152.0 und code-kit 0.124.0 vendort und noch nicht released. Offene Aufgaben stehen im Cockpit. Das Design ist von Johannes freigegeben und liegt im Coding-Cockpit (`25_Coding/obsidian-plugins/drawpad/`).

## Project character

**Projekt:** `drawpad` — Obsidian-Plugin: freie Skizzen und kurze handschriftliche Notizen mit dem Stift (Apple Pencil am iPad), als SVG-Datei im Vault abgelegt. Die Zeichenfläche selbst ist ein Baustein im `obsidian-kit`; DrawPad ist ihr erster Wirt. Autor: Johannes Kaindl.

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
npm run smoke:gui      # GUI-Smoke gegen eine Zweitinstanz (Rezept im Kopf von scripts/gui-smoke.ts; ein Aufruf über ../../tools/obsidian-cdp/messlauf.sh)
npm run shots          # README-Bilder aufnehmen (Rezept im Kopf von scripts/shots.ts, Vertrag docs/images/README.md)
npm run shots:check    # Bild-Standard und Alt-Texte prüfen (readme_lint aus dem Dach-Umfeld)
npm run deploy         # Build + Kopie nach $OBSIDIAN_PLUGIN_DIR (muss gesetzt sein)
npm run release        # Release-Skript im Dach (nur auf Zuruf der Release-Linie)
sh tools/sync-kit.sh   # Kit-Vendoring über das Dach-Werkzeug (Konfiguration: tools/kit-sync.json)
```

## Conventions

- Markdown-Dateien: ein Absatz je Zeile (Johannes' Regel seit 2026-09-19).
- **Der Code liegt in obsidian-kit, nicht hier** (Entscheidung Johannes 2026-12-02: Plugins vendoren nur): App `src/apps/drawpad/` (`mountDrawpad(plugin)`, `DRAWPAD_CSS`, Texte DE und EN), vendort über `tools/kit-sync.json` nach `src/vendor/kit-app/drawpad/`. Hier bleiben `src/main.ts` (ruft `mountDrawpad`, die App hängt die Plugin-API v1 an `plugin.api`), Manifest, `styles.css` (`npm run styles` nach jedem Vendoring, `tests/wiring.test.ts` prüft), Doku, Fixture-Vault und GUI-Smoke. Eine Änderung am Verhalten braucht Kit-Branch, Kit-Tag und Neu-Vendoring; vendorte Dateien nie von Hand ändern. Vorlage ist `yijing-oracle` (Hülle) und `pseudonymizer` (App mit Plugin-API).
- **Neu vendoren (Reihenfolge):** (1) `tools/kit-sync.json`: Refs auf die Tags heben. (2) `sh tools/sync-kit.sh`; meldet das Werkzeug eine „Hülle“, die Module in die Ziele eintragen, bis `--check` grün ist (Ziele: code-kit pure und web nach `src/vendor/kit`, obsidian-kit pure nach `src/vendor/kit`, obsidian nach `src/vendor/kit-obsidian`, die App samt `core/` und `obsidian/` nach `src/vendor/kit-app/drawpad`). (3) `npm run styles` (`SOURCES` braucht nur `DRAWPAD_CSS`, sie trägt die Kit-Blöcke schon). (4) `npm run gate`. (5) GUI-Smoke fahren, bei sichtbarer Änderung die Bilder neu aufnehmen (Skill `readme-shots`).
- **Release-Infrastruktur:** Skripte laufen zentral im Dach (`../../tools/release/`), `release.yml` und die Wächter sind byte-gleich zu `tools/release-template/` bzw. `_docs/templates/scripts/`. Die Bilder liegen in `docs/images/` (Vertrag dort, erzeugt von `scripts/shots.ts`).
- Der Ordner `src/vendor` bleibt im Lint (wie bei `yijing-oracle`): der Store scannt den GitHub-Stand samt Vendor-Code.

## Gotchas

- **`messlauf.sh` nimmt `REPO` als Ordnername unter obsidian-plugins.** In einem Arbeitsbaum ist das dessen Ordner (`drawpad-w45-…`), der Staging-Vault heißt trotzdem `drawpad`: `REPO=<Ordner> VAULT=drawpad`. Mit `REPO=drawpad` baut das Skript den Hauptcheckout und meldet „Build rot“.
- **Stift und Finger im GUI-Smoke sind vom Browser-Protokoll erzeugt (E1, E2), nicht von einem Gerät.** Apple Pencil, Handballen, Scribble und die iPad-WebView misst nur ein Lauf am iPad. Das Dateimenü (C2) wird mit einer Menü-Attrappe ausgelöst. In der Quelltext-Ansicht eines Blatts bleiben dessen Einbettungen im DOM (Breite 0): Messungen nehmen den ersten sichtbaren Treffer.
- **Der Stift-Knopf an der Einbettung braucht in der Lesesicht einen Inline-Block als Wirt.** Bis obsidian-kit 0.147.0 saß er dort unter dem Bild (`span.internal-embed` ist inline, `DRAWPAD_CSS` setzte nur `position: relative`); seit 0.147.1 ist der Wirt ein Inline-Block, Smoke-Punkt C4 misst Lesesicht und Live-Vorschau (Knopf 8 px unter der Bild-Oberkante, innerhalb des Bildes).
- **Am gemessenen iPad meldet der Stift genau einen Druckwert (0,24; der erste Punkt eines Strichs 0).** Gemessen 2026-11-28 und 2026-12-11; ein Bereich „0 bis 0,24“ war eine Fehllesung. Die Einstellungen zeigen dann einen Hinweis. Ob ein anderer Stift oder ein anderes Gerät veränderlichen Druck liefert, ist nicht gemessen.

## Context index

- Für Kit-Vendoring und Tag-Stände: `../../tools/kit-sync/README.md` im Dach; Release und Store: `../../.claude/rules/release-und-store.md`.

- Vor jeder Arbeit am Plugin die freigegebene Spec: `$CODING_COCKPIT_VAULT/25_Coding/obsidian-plugins/drawpad/_SDD/2026-11-30-stift-design.md` (Cockpit, nicht im Repo).
- Für Messwerte und Bediengefühl des Wegwerf-Prototyps: `~/Archive/reste/obsidian-plugins-stift-prototyp/` (archiviert 2026-12-21, ohne `.git`; Verlauf als `stift-prototyp.bundle` und `GIT-LOG.txt` im Ordner) und die Task „Idee — Handschrift und Zeichnen mit dem Apple Pencil am iPad als eigenes Plugin“ im Dach-Cockpit.

## Memory

Projekt-Memory unter `~/.claude/projects/<slug>/memory/`.

## Abweichungen von der Leitkonvention

Keine bekannt.

# AGENTS.md

Orientierung für KI-Agenten (Claude Code, Codex, …) und Mitwirkende an diesem Repository. Workspace-weite Standards (comply-or-explain): siehe [`../../workspace/_docs/CONVENTIONS.md`](../../workspace/_docs/CONVENTIONS.md) (maintainer-lokal, nicht Teil dieses Repos — ignorieren, falls im Klon nicht vorhanden).

**Stand 2026-11-30:** Repo angelegt, kein Code. Das Design ist von Johannes freigegeben und liegt im Coding-Cockpit (`25_Coding/drawpad/`). Gebaut wird erst, wenn die Kit-Etappen 1 bis 3 der Spec stehen; sie warten auf die Kit-Tags aus Welle 39.

## Project character

**Projekt:** `drawpad` — Obsidian-Plugin (in Planung): freie Skizzen und kurze handschriftliche Notizen mit dem Stift (Apple Pencil am iPad), als SVG-Datei im Vault abgelegt. Die Zeichenfläche selbst ist ein Baustein im `obsidian-kit`; DrawPad ist ihr erster Wirt. Autor: Johannes Kaindl.

## Architecture principles

- **Die Zeichenfläche gehört dem Kit, nicht dem Plugin.** DrawPad besitzt die Stift-Einstellungen, die Ablage von Skizzen und die Plugin-API v1 (`requestSketch`). Es erkennt keine Handschrift, erzeugt keine Bilder und schreibt keine Notizen anderer Plugins. Abnehmer rufen den Kit-Aufruf und laufen auch ohne DrawPad.
- **Das SVG ist die Quelle.** Die Rohpunkte stehen als Metadaten im SVG; es gibt keine zweite Datei daneben.

Einzelheiten und Begründungen: Spec, Abschnitte 3 bis 6.

## Commands

Noch offen. Es gibt noch kein Build-Gerüst; die bauende Session legt es zu Beginn von Etappe 4 nach Dach-Standard an (kit-sync, Gates, Release-Infrastruktur per Skill `plugin-release-setup`).

## Conventions

- Markdown-Dateien: ein Absatz je Zeile (Johannes' Regel seit 2026-09-19).
- Weitere Konventionen entstehen mit dem Bau.

## Gotchas

- **Am iPad liefert der Apple Pencil nur einen schmalen Druckbereich, und der erste Punkt eines Strichs hat Druck 0.** Gemessen im Prototyp-Lauf vom 2026-11-28 (Druck 0 bis 0,24); die Normierung steht in der Spec, Abschnitt 4.2.

## Context index

- Vor jeder Arbeit am Plugin die freigegebene Spec: `$CODING_COCKPIT_VAULT/25_Coding/drawpad/_SDD/2026-11-30-stift-design.md` (Cockpit, nicht im Repo).
- Für Messwerte und Bediengefühl des Wegwerf-Prototyps: `../stift-prototyp/` im Dach (lokales Git, nicht veröffentlicht) und die Task „Idee — Handschrift und Zeichnen mit dem Apple Pencil am iPad als eigenes Plugin“ im Dach-Cockpit.

## Memory

Projekt-Memory unter `~/.claude/projects/<slug>/memory/`.

## Abweichungen von der Leitkonvention

Keine bekannt.

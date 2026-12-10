# Contributing to DrawPad

Thanks for your interest in improving **DrawPad**, an Obsidian plugin for sketches and handwritten notes with a pen, mouse or finger, saved as SVG in your vault.

Contributions of all sizes are welcome: bug reports, fixes, docs and features. Before you start, please skim [`AGENTS.md`](AGENTS.md) in the repo root; it holds the architecture, module layout and the engineering conventions. This document is the contributor-facing summary. The conventions follow the workspace's **comply-or-explain** rule: deviate when you have a good reason, and say why in the PR.

## Branch model

- `main` is always green: it must build, pass tests and typecheck at every commit.
- Do feature work on a `feat/<name>` branch and merge into `main` with `--no-ff`.

## Commits

- Follow [Conventional Commits](https://www.conventionalcommits.org/): `feat|fix|docs|chore|refactor|test(scope): …`. The description may be written in German.
- Stage **only the files you touched**. Never use `git add -A`.
- When an AI tool made a substantial contribution, add a `Co-Authored-By:` trailer naming it.

## Tags and remotes

- Releases are tagged with [SemVer](https://semver.org/) **without** a `v` prefix, for example `0.1.0`.
- [Forgejo](https://git.jkaindl.de/jkaindl/drawpad) is the canonical remote (`origin`). The plugin is not published yet, so there is no GitHub mirror and no release.

## Quality gate

Run `npm run gate` before you commit. It runs lint (the same ESLint rules as the Obsidian community review, zero warnings), typecheck for source, tests and scripts, the Vitest suite, the pure-core check and the build. New behaviour arrives with tests; the project is test-driven.

Everything that reads or writes sketch files (the SVG format, the drawing surface, rasterizing) gets a security review with a measurement in a real browser before the first release.

## Architecture constraint

The code of this plugin lives in obsidian-kit under `src/apps/drawpad/`; this repository holds the manifest, `src/main.ts`, the generated `styles.css`, documentation, build and release. The `core/` folder of the app (if the app has one) must stay free of any `obsidian` import (`npm run check:pure` checks the vendored copy). All user-facing strings live in `src/apps/drawpad/strings.ts` in the kit, English canonical plus German. Never edit files under `src/vendor/` by hand; re-vendor with `tools/sync-kit.sh`.

## License of contributions

- **Code** is licensed under **AGPL-3.0-or-later** ([`LICENSE`](LICENSE)). By contributing code you agree that your contribution is licensed the same way.
- **Documentation and other text** is licensed under **CC BY-SA 4.0** ([`LICENSE-DOCS`](LICENSE-DOCS)).

A commercial dual license is available on request; see [`LICENSING.md`](LICENSING.md).

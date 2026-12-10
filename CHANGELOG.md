# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) (without a `v` prefix).

## [Unreleased]

### Added

- Plugin shell for DrawPad: manifest, build, lint and test gate, release infrastructure and the GUI smoke driver. The drawing surface, the sketch files and the plugin API v1 (`requestSketch`) come from the `drawpad` app of obsidian-kit and are vendored with `tools/kit-sync`; the first release follows the kit merge.

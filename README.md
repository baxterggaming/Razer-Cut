# Razer Cut

**A professional AI-assisted video editor built by BluFPS.**

Razer Cut is a cross-platform desktop video-editing application targeting Windows and macOS.

## Current release

The current published build is **v0.3.5**. It is an early-stage editing foundation, not the finished v1.0.0 product.

- **Windows 10/11 (64-bit):** [Download v0.3.5](https://github.com/baxterggaming/Razer-Cut/releases/download/v0.3.5/Razer.Cut-0.3.5-x64.exe)
- **macOS Universal (Intel + Apple Silicon):** [Download v0.3.5](https://github.com/baxterggaming/Razer-Cut/releases/download/v0.3.5/Razer.Cut-0.3.5-mac-universal.dmg)
- [All GitHub releases](https://github.com/baxterggaming/Razer-Cut/releases)

The Universal Mac installer includes separate native FFmpeg binaries for Intel and Apple Silicon, selected automatically by the app.

## v1.0.0 development

The finished product target is **Razer Cut v1.0.0**. Work is tracked on the `v1.0.0-development` branch.

The v1.0.0 goal is a complete, dependable desktop editor with:
- A real multi-track timeline whose preview and exported video stay in sync.
- Reliable project save/reopen, autosave/recovery, and missing-media relinking.
- Video, image, audio, title, overlay, and caption editing.
- Clip trimming, splitting, moving, snapping, undo/redo, and practical transitions.
- Color and audio controls that affect both preview and final export.
- Working AI-assisted rough-cut and caption workflows, not placeholder controls.
- Actual proxy generation and useful export presets.
- Windows and Universal Mac builds with automated release checks.

See [V1.0.0-ROADMAP.md](V1.0.0-ROADMAP.md) for the required feature list and release gates. A successful installer build alone does not qualify as v1.0.0.

## Installation notes

The v0.3.5 Windows build is not code-signed. The macOS build is not signed or notarized, so operating systems may show first-launch security warnings. Only download installers from this official repository.

## Development requirements

- Node.js 24+
- npm
- Windows or macOS for native installer builds

## Development

```bash
npm install
npm run dev
```

## Build installers locally

```bash
npm run build:win
npm run build:mac:universal
```

## Branding assets

Place the official Razer Cut logo at `build/logo.png` (at least 128×128; 512×512 or larger is recommended), then run:

```bash
npm run icons
```

## Auto-updates

Releases are published to GitHub Releases for `baxterggaming/Razer-Cut`. The app checks for updates when packaged.

## Third-party media engine

Razer Cut bundles `ffmpeg-static` 5.3.0. Its upstream README identifies the bundled FFmpeg version as 6.1.1, and the upstream project is marked GNU GPL v3.0 (package metadata: GPL-3.0-or-later). The package's license file is included in the packaged application. Upstream project and source/build notes: https://github.com/eugeneware/ffmpeg-static. FFmpeg 6.1.1 source release: https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz. The wrapper README identifies different platform binary providers; consult those providers for exact build configurations and additional components. The Razer Cut app and FFmpeg component have separate licensing terms.

## Runtime versions

The desktop build targets Electron 45.6.0, Vite 8.4.1, and Node.js 24 for the build workflow. Dependencies are pinned in `package.json` where specified to keep release builds repeatable.

## License

All rights reserved. Copyright © BluFPS.

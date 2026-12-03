# Razer Cut

**A professional AI-assisted video editor built by BluFPS.**

Razer Cut is a cross-platform desktop video-editing project targeting Windows and macOS. The current repository contains the Electron + Vite + React foundation and an initial dark editing workspace.

## Requirements

- Node.js 20+
- npm
- Windows or macOS for native installer builds

## Development

```bash
npm install
npm run dev
```

## Build installers

```bash
npm run build:win
npm run build:mac
npm run build:all
```

The Windows installer targets x64 NSIS. macOS builds target Intel x64 and Apple Silicon arm64 DMG and ZIP. macOS signing/notarization credentials are not included and must be configured for trusted public distribution.

## Branding assets

Place the official BluFPS/Razer Cut logo at `build/logo.png`, then run:

```bash
npm run icons
```

This generates the Windows ICO and macOS ICNS resources.

## Auto-updates

Releases are published to GitHub Releases for `baxterggaming/Razer-Cut`. Set a GitHub Actions secret named `GH_TOKEN` with release permissions before publishing tagged builds. The app checks for updates when packaged.

## Current implementation status

- Electron secure preload boundary and custom window chrome foundation.
- Initial React editing workspace, Media Pool tabs, project start modal and AI assistant UI.
- Native multi-file media selection and file-backed custom media URL scheme.
- Basic timeline state, workspace navigation and low-spec UI toggle.
- Installer configuration and tagged-release workflow.

AI editing, media analysis, speech recognition, full timeline operations, color/audio processing, hardware encoding, YouTube OAuth/upload, and complete proxy generation are planned implementation stages. The visible assistant controls are not a claim that these services are already connected.

## License

All rights reserved. Copyright © BluFPS.

## Project files

Razer Cut projects use the `.rcut` format and store the timeline, media references, and project settings. Media remains on its original local disk path; moving media files may require relinking in a future version.

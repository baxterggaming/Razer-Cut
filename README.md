# Razer Cut

**A professional AI-assisted video editor built by BluFPS.**

Razer Cut is a cross-platform desktop video-editing project targeting Windows and macOS. The current repository contains the Electron 45 + Vite + React foundation and an initial dark editing workspace.

## Requirements

- Node.js 24+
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
- Basic timeline tracks with drag-and-drop media placement and clip reordering.
- Clip selection, splitting, trimming and removal on the video lane.
- Audio import, preview, volume control and soundtrack offset/trim support during export.
- Native `.rcut` project save and reopen.
- FFmpeg MP4 export with progress reporting and source-media path checks.
- Low-spec UI toggle and update-check/install controls.
- Installer configuration and tagged-release workflow.

AI editing, media analysis, speech recognition, advanced timeline editing (transitions, overlays and caption authoring), color grading, multi-track waveform tools, hardware encoding, YouTube OAuth/upload, and complete proxy generation remain planned implementation stages. The visible assistant controls are not a claim that these services are already connected.

## License

All rights reserved. Copyright © BluFPS.

## Project files

Razer Cut projects use the `.rcut` format and store the timeline, media references, and project settings. Media remains on its original local disk path; moving media files may require relinking in a future version.


## Third-party media engine

Razer Cut bundles `ffmpeg-static` 5.3.0. Its upstream README identifies the bundled FFmpeg version as 6.1.1, and the upstream project is marked GNU GPL v3.0 (package metadata: GPL-3.0-or-later). The package's license file is included in the packaged application. Upstream project and source/build notes: https://github.com/eugeneware/ffmpeg-static. FFmpeg 6.1.1 source release: https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz. The wrapper README identifies different platform binary providers; consult those providers for exact build configurations and additional components. The Razer Cut app and FFmpeg component have separate licensing terms.


## Runtime versions

The current desktop build targets Electron 45.6.0, Vite 8.4.1, and Node.js 24 for the build workflow. These dependencies are pinned in `package.json` to keep release builds repeatable.

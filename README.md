# Razer Cut

**A professional AI-assisted video editor built by BluFPS.**

Razer Cut is a cross-platform desktop video-editing project targeting Windows and macOS.

## Download

Open the [Releases page](https://github.com/baxterggaming/Razer-Cut/releases) and download the latest build:

- **Windows 10/11 (64-bit):** `Razer-Cut-0.3.5-x64.exe`
- **macOS (one Universal build):** `Razer-Cut-0.3.5-mac-universal.dmg`

The single macOS Universal installer supports both Intel Macs and Apple Silicon Macs (M1/M2/M3/M4). It includes separate native FFmpeg binaries for each processor family, selected automatically by the app.

## Installation instructions

### Windows

1. Download `Razer-Cut-0.3.5-x64.exe` from Releases.
2. Open the downloaded installer.
3. If Windows displays an unrecognized-publisher warning, verify that the file came from this official repository before choosing **More info → Run anyway**. This build is not code-signed.
4. Choose an installation folder and complete setup.
5. Launch **Razer Cut** from the desktop shortcut or Start menu.

### macOS (Intel and Apple Silicon)

1. Download `Razer-Cut-0.3.5-mac-universal.dmg` from Releases.
2. Open the DMG file.
3. Drag **Razer Cut** into the **Applications** folder.
4. Eject the mounted installer image and open Razer Cut from Applications.
5. If macOS blocks the first launch because the app is not notarized, only proceed if the DMG came directly from this official GitHub Releases page. Open **System Settings → Privacy & Security** and use **Open Anyway** for Razer Cut if macOS offers that option.

The macOS build is configured as a Universal app for Intel and Apple Silicon. It is not signed or notarized yet, so macOS may show a first-launch security warning.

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

The macOS Universal build uses electron-builder's universal target and produces one DMG and one ZIP containing the app for both Mac processor families. The workflow stages native FFmpeg binaries for both architectures as separate resources.

## Branding assets

Place the official Razer Cut logo at `build/logo.png` (at least 128×128; 512×512 or larger is recommended), then run:

```bash
npm run icons
```

This generates the Windows ICO and macOS ICNS resources.

## Auto-updates

Releases are published to GitHub Releases for `baxterggaming/Razer-Cut`. The app checks for updates when packaged. Public distribution should be code-signed/notarized before a stable release.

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
- Windows x64 and macOS Universal installer workflows.

AI editing, media analysis, speech recognition, advanced timeline editing (transitions, overlays and caption authoring), color grading, multi-track waveform tools, hardware encoding, YouTube OAuth/upload, and complete proxy generation remain planned implementation stages. The visible assistant controls are not a claim that these services are already connected.

## Project files

Razer Cut projects use the `.rcut` format and store the timeline, media references, and project settings. Media remains on its original local disk path; moving media files may require relinking in a future version.

## Third-party media engine

Razer Cut bundles `ffmpeg-static` 5.3.0. Its upstream README identifies the bundled FFmpeg version as 6.1.1, and the upstream project is marked GNU GPL v3.0 (package metadata: GPL-3.0-or-later). The package's license file is included in the packaged application. Upstream project and source/build notes: https://github.com/eugeneware/ffmpeg-static. FFmpeg 6.1.1 source release: https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz. The wrapper README identifies different platform binary providers; consult those providers for exact build configurations and additional components. The Razer Cut app and FFmpeg component have separate licensing terms.

## Runtime versions

The desktop build targets Electron 45.6.0, Vite 8.4.1, and Node.js 24 for the build workflow. Dependencies are pinned in `package.json` where specified to keep release builds repeatable.

## License

All rights reserved. Copyright © BluFPS.

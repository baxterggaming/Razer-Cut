# Razer Cut

**A desktop video editor built by BluFPS.**

Razer Cut is a local-first desktop video editor for Windows and macOS.

## Current release

The current published build remains **v0.3.5** until the v0.4.0 release has passed its Windows and macOS build checks.

- **Windows 10/11 (64-bit):** [Download the latest release](https://github.com/baxterggaming/Razer-Cut/releases/latest)
- **macOS Universal (Intel + Apple Silicon):** [Download the latest release](https://github.com/baxterggaming/Razer-Cut/releases/latest)
- [All GitHub releases](https://github.com/baxterggaming/Razer-Cut/releases)

## v0.4.0 release scope

v0.4.0 is a focused early-access milestone, not the final v1.0.0 feature set.

Included capabilities:
- Import local video, image, and audio files.
- Organize video, overlay/image, audio, and caption lanes on a timeline.
- Move clips with magnetic snapping to nearby edit points, split and trim video clips, prevent accidental V1 overlaps, and use undo/redo for timeline edits.
- Preview imported media and play sequential video clips.
- Add and edit manual caption clips for the preview.
- Adjust brightness, contrast, and saturation for video clips.
- Save and reopen `.rcut` project files.
- Relink source media when project files are moved to another computer or folder.
- Export an MP4 using the bundled FFmpeg engine.
- Check for app updates from GitHub Releases.

## Known limitations

- V2 image/video overlays and manual caption clips are composited into exported MP4 files. Overlay transform/opacity controls, transitions, keyframes, and advanced audio mixing are still in development.
- AI Edit has a secure service integration, reference upload, validated timeline-plan engine, licensed Wikimedia Commons B-roll lookup, AI asset import, and Undo/Redo/Replace controls. A live AI service endpoint is not included or configured, so AI generation remains unavailable until the Cloudflare Worker in `AI-SERVICE-DEPLOY.md` is deployed and connected.
- MP4 export supports 720p or 1080p, 24/30/60 FPS, and Draft, Balanced, or High quality. Proxy generation, hardware-accelerated export, bitrate controls, and YouTube publishing are not implemented. MP4 export can be cancelled while rendering.
- Projects autosave locally after changes and attempt to restore the most recent recovery snapshot on the next launch. Use Save Project to create a portable `.rcut` file; autosave is a recovery safety net, not a replacement for manual project backups.
- The macOS build is not signed or notarized, and the Windows installer is not code-signed. The operating system may show security warnings.

Only download installers from this official repository.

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
npm run test
npm run build
npm run build:win
npm run build:mac:universal
```

## Auto-updates

Packaged builds check GitHub Releases for updates. The v0.4.0 release workflow publishes only when a version tag (for example, `v0.4.0`) is pushed after platform build jobs succeed.

## Third-party media engine

Razer Cut bundles `ffmpeg-static` 5.3.0. Its upstream README identifies the bundled FFmpeg version as 6.1.1, and the upstream project is marked GNU GPL v3.0 (package metadata: GPL-3.0-or-later). The package's license file is included in the packaged application. Upstream project and source/build notes: https://github.com/eugeneware/ffmpeg-static. FFmpeg 6.1.1 source release: https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz. The wrapper README identifies different platform binary providers; consult those providers for exact build configurations and additional components. The Razer Cut app and FFmpeg component have separate licensing terms.

## Runtime versions

The desktop build targets Electron 45.6.0, Vite 8.4.1, and Node.js 24 for the build workflow. Dependencies are pinned in `package.json` where specified to keep release builds repeatable.

## License

All rights reserved. Copyright © BluFPS.

# Razer Cut

**A desktop video editor built by BluFPS.**

Razer Cut is a local-first desktop video editor for Windows and macOS.

## Current release

The current published build is **v0.6.5** (early-access prerelease, published December 4, 2026). Windows x64 and universal macOS installers are published on GitHub Releases.

- **Windows 10/11 (64-bit):** [Download the latest release](https://github.com/baxterggaming/Razer-Cut/releases/latest)
- **macOS Universal (Intel + Apple Silicon):** [Download the latest release](https://github.com/baxterggaming/Razer-Cut/releases/latest)
- [All GitHub releases](https://github.com/baxterggaming/Razer-Cut/releases)

## Current v0.6.5 capabilities

The v0.6.5 early-access build includes the following editing capabilities. AI Edit now has an active assistant panel and direct timeline-edit workflow; connect the free Cloudflare AI service to run model-powered commands. The v0.6.5 Windows and universal macOS installer builds completed successfully in GitHub Actions.

Included capabilities:
- Start from the project library, create a project, open recent projects, and choose Manual Edit; AI Edit is clearly marked Coming Soon.
- Import local video, image, and audio files into the Media Pool; preview, search, sort, and organize assets, and relink missing source media.
- Use a dedicated right-side Inspector dock for controls associated with the selected clip.
- Use the guided in-app Report a Bug form to describe the issue, reproduction steps, expected result, and actual result. It adds app version, OS, architecture, active workspace, track count, clip count, and media count, then opens a GitHub draft for the user to review and submit. The app does not silently publish reports. No project files, media, file paths, or private tokens are attached.
- Organize video, overlay/image, multiple independent audio lanes, and caption lanes on a timeline. Add extra audio lanes as needed and mix their clips into the exported soundtrack.
- Move clips with magnetic snapping to nearby edit points, split and trim video, audio, image, and caption clips at the sequence playhead, ripple-delete a gap across tracks, prevent accidental V1 overlaps, and use undo/redo for timeline edits.
- Use keyboard shortcuts: Space to play/pause, S to split at the playhead, Delete/Backspace to remove a selected clip, R to ripple-delete, Ctrl/Cmd+S to save, and Ctrl/Cmd+Z / Ctrl/Cmd+Y to undo/redo.
- Position, scale, and adjust opacity for V2 image/video overlays; exported overlays use the same transform settings.
- Import and export SRT subtitle files, edit caption clips, and render captions into MP4 exports.
- Adjust audio clip volume and fade-in/fade-out levels across multiple audio lanes.
- Adjust video clip playback speed, 90-degree rotation, crop/zoom, horizontal/vertical flips, and original clip audio volume.
- Apply per-clip video fade-in and fade-out transitions.
- Export in widescreen 16:9, vertical 9:16, or square 1:1 formats, with center-cropping for vertical and square output.
- Zoom the timeline view out to see longer edits.
- Preview imported media and play sequential video clips.
- Add and edit manual caption clips for the preview, including text size, text color, background color, and background opacity.
- Adjust brightness, contrast, and saturation for video clips.
- Save and reopen `.rcut` project files.
- Relink source media when project files are moved to another computer or folder.
- Export MP4 using bundled FFmpeg with 720p/1080p, 24/30/60 FPS, Draft/Balanced/High quality, and in-progress export cancellation.
- Check for app updates from GitHub Releases, automatically download available updates, show download progress, and offer restart-to-install.

## Known limitations

- V2 image/video overlays and manual caption clips are composited into exported MP4 files. Cross-dissolve transitions, animated keyframes, multiple independent audio buses, and advanced audio mixing are still in development.
- AI editing requires the separately deployed free Cloudflare Workers AI service. The assistant UI and timeline-edit pipeline are included, but the Worker must be deployed and its HTTPS endpoint and private access token configured before model-powered commands work. Free daily quota applies; no paid fallback is enabled.
- MP4 export supports 720p or 1080p, 16:9 / 9:16 / 1:1 aspect ratios, 24/30/60 FPS, and Draft, Balanced, or High quality. Proxy generation, hardware-accelerated export, bitrate controls, and direct in-app YouTube API uploads are not implemented. After export, Razer Cut can open YouTube Studio so you can manually select and upload the rendered MP4. MP4 export can be cancelled while rendering.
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

Packaged builds check GitHub Releases at startup and can check on demand. Available updates download automatically; the app reports checking, up-to-date, download progress, ready-to-install, and error states. Restart to install a downloaded update. The v0.6.5 release includes the Windows `latest.yml` and macOS `latest-mac.yml` metadata files required by electron-updater. This confirms the release feed is published, but an end-to-end install test still requires running an older packaged build and allowing it to download and install v0.4.2. After a version-matched release candidate is merged into `main`, the workflow builds both installers and automatically creates a prerelease tag matching `package.json` (for example, `v0.4.0`) once both platform builds pass. Pushing a matching version tag manually is also supported.

## Third-party media engine

Razer Cut bundles `ffmpeg-static` 5.3.0. Its upstream README identifies the bundled FFmpeg version as 6.1.1, and the upstream project is marked GNU GPL v3.0 (package metadata: GPL-3.0-or-later). The package's license file is included in the packaged application. Upstream project and source/build notes: https://github.com/eugeneware/ffmpeg-static. FFmpeg 6.1.1 source release: https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz. The wrapper README identifies different platform binary providers; consult those providers for exact build configurations and additional components. The Razer Cut app and FFmpeg component have separate licensing terms.

## Runtime versions

The desktop build targets Electron 45.6.0, Vite 8.4.1, and Node.js 24 for the build workflow. Dependencies are pinned in `package.json` where specified to keep release builds repeatable.

## License

All rights reserved. Copyright © BluFPS.

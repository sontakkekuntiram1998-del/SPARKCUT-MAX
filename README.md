# SPARKCUT PRO (v1 core)
Offline-capable PWA video editor. Files: index.html, css/app.css, js/app.js, service-worker.js, manifest.webmanifest, icons/. No dependencies, no build step.

## Deploy on GitHub Pages (free HTTPS, required for install)
1. github.com -> New repository -> name `sparkcut-pro` (Public).
2. Upload everything inside this folder (keep the css/js/icons folders).
3. Settings -> Pages -> Source: Deploy from branch -> main / root -> Save.
4. After ~1 minute open https://YOURNAME.github.io/sparkcut-pro/

## Install on Android (Chrome)
Open the link -> menu (three dots) -> Install app / Add to Home screen -> Install.

## Install on iPhone (Safari only)
Open the link in Safari -> Share button -> Add to Home Screen -> Add.

## Install on PC (Chrome/Edge)
Open the link -> install icon in the address bar -> Install.

## Implemented (v2)
Local FFmpeg engine (offline, no CDN): precise re-encode export, fast keyframe cut (no re-encode), audio-only M4A export, multi-segment timeline with millisecond cutting, split, ripple delete, keep range, undo/redo, speed 0.25x-4x, rotate, flip, brightness/contrast/saturation, fades, volume/mute, captions (add, SRT/VTT import and export, burned into video), title text, thumbnail JPG, 9:16 / 16:9 / 1:1 / 4:5 / original, 480-1080p, 24/30/60 fps, quality presets, progress, cancel, share, project save/restore (IndexedDB), offline shell.
Large files are read through a mounted file system, not copied into memory.

## Not included
Multi-track audio mixing, transitions, AI features, picture-in-picture and chroma key. See THIRD-PARTY.md before selling.

# Habitat

**Mindful by design.** Habitat is a local-first desktop and web application concept that helps users become more aware of unconscious face-touching.

## Current milestone

The first milestone is a reliable webcam foundation:
- Explicit camera start and stop controls
- Clear permission and device error messages
- Camera stream cleanup when the app unmounts
- No recording, upload, or cloud processing

Face and hand landmark detection are not enabled yet. They will be introduced as separate, testable modules after camera lifecycle behaviour is verified.

## Stack

- React 19
- Vite 6
- MediaPipe Tasks Vision (reserved for the upcoming on-device vision milestone)
- Browser MediaDevices API for camera access

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A modern browser with webcam support

## Development

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Camera access requires localhost or HTTPS and explicit browser permission.

## Production build

```bash
npm run build
npm run preview
```

## Privacy principles

- Camera access starts only after the user presses **Start camera**.
- The stream stays in the browser; Habitat does not upload frames.
- Stopping the camera releases its media tracks.
- This milestone does not record or save video.

## Roadmap

1. Camera lifecycle and permission handling
2. Face Landmarker in isolation
3. Hand Landmarker in isolation
4. Face-region proximity and temporal validation
5. Gentle visual alerts and local event history
6. Tauri desktop packaging

A webcam-based system can estimate proximity; it cannot reliably prove physical skin contact from 2D landmarks alone. Events will therefore be labelled as potential face touches.

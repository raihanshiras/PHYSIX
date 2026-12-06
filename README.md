# Habitat

**Mindful by design.** Habitat is a local-first web and desktop application concept that helps users become more aware of unconscious face-touching.

## Current milestone: Face Landmarker

- Explicit camera start and stop controls
- On-device MediaPipe Face Landmarker inference
- Face bounding overlay and sampled landmark points
- GPU initialization with CPU fallback
- Controlled inference cadence (15 FPS target)
- Camera/model cleanup when monitoring stops
- No video recording, upload, or cloud processing

Hand tracking and face-touch classification are not implemented yet. A face detected by this milestone is not a face-touch event.

## Stack

- React 19
- Vite 6
- MediaPipe Tasks Vision 0.10.21
- Browser MediaDevices API

## Development

```bash
npm install
npm run dev
```

The preparation script copies MediaPipe WASM assets locally and downloads the Face Landmarker model into `public/models` if it is not already present. Camera access requires localhost or HTTPS and explicit browser permission.

## Production build

```bash
npm run build
npm run preview
```

## Privacy

- Camera access starts only after the user presses **Start camera**.
- Video frames are processed in the browser and are not uploaded or recorded.
- The model is downloaded once during setup; inference itself runs locally.
- Stopping the camera also stops the face inference loop and closes the model.

## Roadmap

1. Camera lifecycle and permission handling — complete
2. Face Landmarker — current
3. Hand Landmarker
4. Face-region mapping and hand-to-face proximity
5. Temporal validation and gentle visual alerts
6. Local event history
7. Tauri desktop packaging

A webcam-based system can estimate proximity; it cannot reliably prove physical skin contact from 2D landmarks alone. Events will be labelled as potential face touches.
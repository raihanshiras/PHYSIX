# Habitat

**Mindful by design.** Habitat is a local-first web and desktop application concept that helps users become more aware of unconscious face-touching.

## Current milestone: Face + Hand Landmarkers

- Explicit camera start and stop controls
- On-device MediaPipe Face Landmarker inference
- On-device MediaPipe Hand Landmarker inference for up to two hands
- Face bounding overlay and sampled facial landmark points
- Hand skeleton overlay with 21 landmarks per detected hand
- GPU initialization with CPU fallback for both models
- Controlled inference cadence (face: 15 FPS target; hands: 12 FPS target)
- Camera/model cleanup when monitoring stops
- No video recording, upload, or cloud processing

This milestone tracks face and hand landmarks independently. It does **not** yet classify face-touch events or prove physical skin contact.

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

The preparation script copies MediaPipe WASM assets locally and downloads the Face and Hand Landmarker models into `public/models` if they are not already present. Camera access requires localhost or HTTPS and explicit browser permission. The first setup needs internet access to fetch the model files; inference subsequently runs locally.

## Production build

```bash
npm run build
npm run preview
```

## Privacy

- Camera access starts only after the user presses **Start camera**.
- Video frames are processed in the browser and are not uploaded or recorded.
- Models are downloaded during setup; inference itself runs locally.
- Stopping the camera stops both inference loops and closes both model instances.

## Roadmap

1. Camera lifecycle and permission handling — complete
2. Face Landmarker — complete
3. Hand Landmarker — complete
4. Face-region mapping and hand-to-face proximity
5. Temporal validation and gentle visual alerts
6. Local event history
7. Tauri desktop packaging

A webcam-based system can estimate proximity; it cannot reliably prove physical skin contact from 2D landmarks alone. Events will be labelled as potential face touches.

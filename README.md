# Habitat

**Mindful by design.** Habitat is a local-first web and desktop application concept that helps users become more aware of unconscious face-touching.

## Current milestone: Temporal Face-Touch Validation

- Explicit camera start and stop controls
- On-device MediaPipe Face Landmarker inference
- On-device MediaPipe Hand Landmarker inference for up to two hands
- Face bounding overlay and sampled facial landmark points
- Hand skeleton overlay with 21 landmarks per detected hand
- GPU initialization with CPU fallback for both models
- Controlled inference cadence (face: 15 FPS target; hands: 12 FPS target)
- Camera/model cleanup when monitoring stops
- Fingertip-to-facial-region proximity measurements normalized by face width
- Five fingertip landmarks checked against forehead, nose, cheeks, and chin regions
- Proximity bands: SAFE, APPROACHING, NEAR_FACE, VERY_NEAR
- Temporal validation with distance smoothing, hysteresis, and sustained-duration checks
- One-shot visual potential-touch alerts with a 3-second cooldown and session-only event count
- No video recording, upload, or cloud processing

The proximity engine estimates 2D fingertip-to-face-region distances and normalizes them by face width. Its initial thresholds are heuristic starting points that require real-world calibration. It does **not** classify face-touch events or prove physical skin contact. A fingertip can appear close in the image while being physically in front of or behind the face.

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
4. Face-region mapping and hand-to-face proximity — implemented, experimental
5. Temporal validation and gentle visual alerts — implemented experimentally
6. Local event history
7. Tauri desktop packaging

A webcam-based system can estimate proximity; it cannot reliably prove physical skin contact from 2D landmarks alone. Events will be labelled as potential face touches.

## Temporal validation (experimental)

The current validator starts a candidate when the nearest fingertip is at or below 0.14 face-width units, smooths the distance, and requires the same hand/fingertip to remain within a hysteresis band for at least 450 ms. A sustained reading above 0.20 face-width units, a missing hand, or a long sampling gap cancels the candidate. After an alert, the validator stays latched until the hand is away for 650 ms, then applies a 3-second cooldown.

These values are starting heuristics and need calibration across different cameras, lighting, face sizes, and hand positions. Alerts are labelled **potential face touch**: the 2D camera estimate cannot prove skin contact. Event counts are held in memory for the current camera session only and are cleared when monitoring stops. No frames or event history are uploaded or persisted.

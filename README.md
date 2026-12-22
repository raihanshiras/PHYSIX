# Habitat

**Mindful by design.** Habitat is a local-first web application concept that helps users become more aware of unconscious face-touching.

## Current milestone: Calibrated 2D proximity and temporal validation

- Explicit camera start and stop controls.
- On-device MediaPipe Face and Hand Landmarker inference.
- Face and hand landmark overlays; up to two hands.
- GPU initialization with CPU fallback.
- Fingertip-to-region measurements normalized by face width.
- Six approximate face regions: forehead, nose, left cheek, right cheek, mouth, and chin.
- Optional per-camera calibration using repeated resting-distance and close-approach samples.
- Temporal validation with smoothing, hysteresis, identity continuity, and a sustained-duration requirement.
- One-shot potential-touch alerts, cooldown, and session-only event count.
- No video recording, upload, or cloud inference.

## Calibration

Start the camera and select **Calibrate** in the proximity panel. Capture five samples at a comfortable resting distance, then five samples while bringing a fingertip close without touching the face. The profile is stored in local browser storage under a camera-specific key. Recalibration is available if the camera or setup changes.

Calibration learns image-space distance bands from the captured examples. It does not estimate 3D depth, model skin geometry, or confirm physical contact. If the safe and close captures are too similar, the profile is rejected rather than silently saving unreliable thresholds.

## Important limitations

The face regions are represented by small groups of MediaPipe Face Mesh landmarks and their centers, not anatomical surface polygons. The engine currently measures 2D image-plane distances. Perspective, head rotation, occlusion, camera placement, and a hand moving in front of or behind the face can all affect the estimate. Alerts are therefore labelled **potential face touch**, never confirmed contact.

Calibration and temporal thresholds are experimental heuristics, not clinically validated measurements. Validate across cameras, lighting, skin tones, hand sizes, and user behaviour before relying on alerts.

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

The preparation script copies MediaPipe WASM assets locally and downloads the Face and Hand Landmarker models into `public/models` if they are not already present. Camera access requires localhost or HTTPS and explicit browser permission. Initial model setup requires internet access; inference subsequently runs locally.

## Production build and tests

```bash
npm test
npm run build
npm run preview
```

## Privacy

- Camera access starts only after the user presses **Start camera**.
- Video frames are processed in the browser and are not uploaded or recorded.
- Calibration profiles are stored in local browser storage. They contain numeric distance thresholds and a camera-derived key, not video or images.
- Stopping the camera stops inference loops and closes model instances.
- Event counts are held in memory for the current session only.

## Roadmap

1. Camera lifecycle and permission handling — complete.
2. Face Landmarker — complete.
3. Hand Landmarker — complete.
4. Six-region fingertip proximity — experimental.
5. Local camera calibration — experimental.
6. Temporal validation and gentle visual alerts — experimental.
7. Local event history.
8. Tauri desktop packaging.

# Habitat

**Mindful by design.** Habitat is a local-first web application that helps users become more aware of unconscious face-touching.

## Current capabilities

- Monitor view with a live camera preview and a compact frosted-glass awareness status.
- Activity view with session metrics, an event timeline, facial-region distribution, detection-engine status, proximity thresholds, landmark coverage, and a session event log.
- Settings view for detection sensitivity, confirmation duration, alert cooldown, and face/hand landmark overlays.
- On-device MediaPipe Face and Hand Landmarker inference, supporting up to two hands.
- Fingertip-to-region measurements normalized by face width across six approximate regions: forehead, nose, both cheeks, mouth, and chin.
- Optional per-camera calibration stored locally in the browser.
- Temporal validation with smoothing, hysteresis, fingertip identity continuity, and sustained-duration checks.
- Camera controls, GPU-to-CPU recovery for hand inference, and explicit privacy messaging.

## Activity and analytics

Activity analytics are derived from actual validated potential-touch events in the current camera session. The event timeline and region summaries are not populated with sample data. Event records are held in memory and cleared when the camera session stops or the page is reloaded; they are not uploaded or persisted.

Events are called **potential touches** because a 2D webcam estimate cannot confirm physical skin contact. The app records the detected fingertip, approximate facial region, hand index, normalized image-space distance, and validation duration.

## Settings

Detection sensitivity scales the effective image-space enter/release thresholds. Confirmation duration and cooldown configure the temporal validator. Landmark overlay settings control only the on-screen face and hand drawings; the detectors continue running while the camera is active.

Preferences are stored locally in browser storage. Camera calibration profiles are stored separately per camera.

## Important limitations

The face regions are represented by small groups of MediaPipe Face Mesh landmarks and their centers, not anatomical surface polygons. The engine measures 2D image-plane distances. Perspective, head rotation, occlusion, camera placement, and a hand moving in front of or behind the face can all affect the estimate. It cannot infer physical skin contact or true 3D depth.

Thresholds and calibration are experimental heuristics, not clinically validated measurements. Validate across cameras, lighting, skin tones, hand sizes, and user behaviour before relying on alerts.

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

- Camera access starts only after the user presses **Start monitoring**.
- Video frames are processed in the browser and are not uploaded or recorded.
- Calibration profiles and preferences are stored in browser local storage.
- Session event records remain in memory only and are cleared when monitoring stops.
- Stopping the camera stops inference loops and closes both model instances.

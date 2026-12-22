import { CALIBRATION_REGIONS } from "../calibration/calibrationProfile.js";

const FACE_REGION_LANDMARKS = {
  forehead: [10, 109, 338],
  nose: [1, 6, 197, 195],
  // Video inference is unmirrored; preview is mirrored with CSS.
  "left cheek": [425, 280, 346, 352],
  "right cheek": [205, 50, 117, 123],
  mouth: [13, 14, 78, 308],
  chin: [152, 148, 377],
};
const FINGERTIPS = [
  { name: "thumb", index: 4 }, { name: "index", index: 8 },
  { name: "middle", index: 12 }, { name: "ring", index: 16 },
  { name: "little", index: 20 },
];

export const PROXIMITY_THRESHOLDS = Object.freeze({ approaching: 0.45, nearFace: 0.25, veryNear: 0.14, release: 0.20 });

function distance2D(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function averagePoint(points) {
  if (!points.length) return null;
  return points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 });
}
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

export function calculateProximity(faceLandmarks, handLandmarks, calibrationProfile = null, sensitivity = 1) {
  if (!faceLandmarks || faceLandmarks.length < 468) return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null, regionCenters: [] };
  const left = faceLandmarks[234], right = faceLandmarks[454];
  if (!left || !right) return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null, regionCenters: [] };
  const faceWidth = distance2D(left, right);
  if (!Number.isFinite(faceWidth) || faceWidth < 0.001) return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null, regionCenters: [] };

  const regions = CALIBRATION_REGIONS.map(name => {
    const points = FACE_REGION_LANDMARKS[name].map(index => faceLandmarks[index]).filter(Boolean);
    return { name, center: averagePoint(points), landmarkCount: points.length };
  }).filter(region => region.center);
  const measurements = [];
  (handLandmarks ?? []).forEach((hand, handIndex) => {
    FINGERTIPS.forEach(({ name, index }) => {
      const tip = hand?.[index];
      if (!tip || !Number.isFinite(tip.x) || !Number.isFinite(tip.y)) return;
      for (const region of regions) {
        const distance = distance2D(tip, region.center) / faceWidth;
        const calibrated = calibrationProfile?.thresholds?.[region.name];
        const enterDistance = clamp((calibrated?.enter ?? PROXIMITY_THRESHOLDS.veryNear) * sensitivity, 0.035, 0.30);
        const releaseDistance = clamp((calibrated?.release ?? PROXIMITY_THRESHOLDS.release) * sensitivity, enterDistance + 0.015, 0.36);
        let state = "SAFE";
        if (distance <= enterDistance) state = "VERY_NEAR";
        else if (distance <= PROXIMITY_THRESHOLDS.nearFace * sensitivity) state = "NEAR_FACE";
        else if (distance <= PROXIMITY_THRESHOLDS.approaching * sensitivity) state = "APPROACHING";
        measurements.push({ hand: handIndex + 1, finger: name, region: region.name, distance, enterDistance, releaseDistance, state });
      }
    });
  });
  measurements.sort((a, b) => a.distance - b.distance);
  const closest = measurements[0] ?? null;
  return {
    status: closest?.state ?? "NO_HAND",
    closest,
    measurements,
    faceWidth,
    regionCenters: regions.map(({ name, center, landmarkCount }) => ({ name, x: center.x, y: center.y, landmarkCount })),
  };
}

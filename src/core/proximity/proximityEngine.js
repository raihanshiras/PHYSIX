const FACE_REGION_LANDMARKS = {
  forehead: [10],
  nose: [1, 6],
  // The video frame sent to MediaPipe is unmirrored; the preview is mirrored in CSS.
  // These landmark groups therefore appear on the opposite screen side from the
  // user's anatomical left/right. Keep the labels aligned with the mirrored preview.
  "left cheek": [425, 280, 346],
  "right cheek": [205, 50, 117],
};
const FINGERTIPS = [
  { name: "thumb", index: 4 },
  { name: "index", index: 8 },
  { name: "middle", index: 12 },
  { name: "ring", index: 16 },
  { name: "little", index: 20 },
];

// Initial heuristic bands. These are calibration starting points, not validated contact thresholds.
export const PROXIMITY_THRESHOLDS = {
  approaching: 0.45,
  nearFace: 0.25,
  veryNear: 0.14,
};

function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function averagePoint(points) {
  if (!points.length) return null;
  return points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 });
}

function getFaceRegions(face) {
  const regions = [];
  for (const [name, indexes] of Object.entries(FACE_REGION_LANDMARKS)) {
    const points = indexes.map(index => face[index]).filter(Boolean);
    const center = averagePoint(points);
    if (center) regions.push({ name, center });
  }
  return regions;
}

function classifyDistance(distance) {
  if (distance <= PROXIMITY_THRESHOLDS.veryNear) return "VERY_NEAR";
  if (distance <= PROXIMITY_THRESHOLDS.nearFace) return "NEAR_FACE";
  if (distance <= PROXIMITY_THRESHOLDS.approaching) return "APPROACHING";
  return "SAFE";
}

/**
 * Calculates image-plane fingertip proximity to approximate facial regions.
 * Distances are normalized by face width. This estimates proximity only; it cannot prove contact.
 */
export function calculateProximity(faceLandmarks, handLandmarks) {
  if (!faceLandmarks || faceLandmarks.length < 468) {
    return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null };
  }
  const leftSide = faceLandmarks[234];
  const rightSide = faceLandmarks[454];
  if (!leftSide || !rightSide) {
    return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null };
  }
  const faceWidth = distance2D(leftSide, rightSide);
  if (!Number.isFinite(faceWidth) || faceWidth < 0.001) {
    return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null };
  }
  const regions = getFaceRegions(faceLandmarks);
  const measurements = [];
  (handLandmarks ?? []).forEach((hand, handIndex) => {
    FINGERTIPS.forEach(({ name, index }) => {
      const tip = hand?.[index];
      if (!tip) return;
      let nearest = null;
      for (const region of regions) {
        const normalizedDistance = distance2D(tip, region.center) / faceWidth;
        if (!nearest || normalizedDistance < nearest.distance) {
          nearest = { hand: handIndex + 1, finger: name, region: region.name, distance: normalizedDistance };
        }
      }
      if (nearest) measurements.push({ ...nearest, state: classifyDistance(nearest.distance) });
    });
  });
  measurements.sort((a, b) => a.distance - b.distance);
  const closest = measurements[0] ?? null;
  return {
    status: closest?.state ?? "NO_HAND",
    closest,
    measurements,
    faceWidth,
  };
}

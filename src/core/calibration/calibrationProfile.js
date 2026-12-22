export const CALIBRATION_REGIONS = ["forehead", "nose", "left cheek", "right cheek", "mouth", "chin"];

const STORAGE_PREFIX = "habitat.calibration.v1";

export function createCameraKey(trackSettings = {}, trackLabel = "") {
  const raw = [trackSettings.deviceId || "", trackSettings.width || "", trackSettings.height || "", trackLabel || ""].join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) { hash ^= raw.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return "camera-" + (hash >>> 0).toString(16);
}
function median(values) {
  const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
export function createCalibrationProfile({ cameraKey, safeSamples, nearSamples, createdAt = Date.now() }) {
  if (!cameraKey) throw new Error("A camera profile key is required.");
  const thresholds = {};
  for (const region of CALIBRATION_REGIONS) {
    const safe = safeSamples?.[region] ?? [], near = nearSamples?.[region] ?? [];
    if (safe.length < 5 || near.length < 5) throw new Error("Capture at least five safe and five near samples for " + region + ".");
    const safeMedian = median(safe), nearMedian = median(near);
    if (safeMedian === null || nearMedian === null || safeMedian <= nearMedian + 0.015) throw new Error("The safe and near captures for " + region + " are not distinct enough. Please retake them.");
    const separation = safeMedian - nearMedian;
    const enter = Math.max(0.045, Math.min(0.20, nearMedian + separation * 0.30));
    thresholds[region] = { enter, release: Math.min(0.24, enter + Math.max(0.025, separation * 0.25)), safeMedian, nearMedian };
  }
  return { version: 1, cameraKey, createdAt, thresholds };
}
export function isCalibrationProfile(value) {
  return Boolean(value && value.version === 1 && typeof value.cameraKey === "string" && CALIBRATION_REGIONS.every(region => {
    const item = value.thresholds?.[region];
    return Number.isFinite(item?.enter) && Number.isFinite(item?.release) && item.enter > 0 && item.release > item.enter && item.release <= 0.3;
  }));
}
export function saveCalibrationProfile(profile, storage = globalThis.localStorage) {
  if (!isCalibrationProfile(profile)) throw new Error("Cannot save an invalid calibration profile.");
  storage?.setItem(STORAGE_PREFIX + "." + profile.cameraKey, JSON.stringify(profile));
  return profile;
}
export function loadCalibrationProfile(cameraKey, storage = globalThis.localStorage) {
  if (!cameraKey || !storage) return null;
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_PREFIX + "." + cameraKey) || "null");
    return isCalibrationProfile(parsed) && parsed.cameraKey === cameraKey ? parsed : null;
  } catch { return null; }
}
export function removeCalibrationProfile(cameraKey, storage = globalThis.localStorage) {
  if (!cameraKey || !storage) return false;
  storage.removeItem(STORAGE_PREFIX + "." + cameraKey);
  return true;
}

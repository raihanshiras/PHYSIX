export const DEFAULT_APP_SETTINGS = Object.freeze({
  sensitivity: 1,
  confirmationMs: 450,
  cooldownMs: 3000,
  showFaceLandmarks: true,
  showHandLandmarks: true,
});

const STORAGE_KEY = "habitat.settings.v1";
const CONFIRMATION_OPTIONS = [300, 450, 600, 800, 1000];
const COOLDOWN_OPTIONS = [1500, 3000, 5000, 8000, 10000];

export function normalizeAppSettings(value = {}) {
  const sensitivity = Number(value.sensitivity);
  const confirmationMs = Number(value.confirmationMs);
  const cooldownMs = Number(value.cooldownMs);
  return {
    sensitivity: Number.isFinite(sensitivity) ? Math.min(1.5, Math.max(0.75, sensitivity)) : DEFAULT_APP_SETTINGS.sensitivity,
    confirmationMs: CONFIRMATION_OPTIONS.includes(confirmationMs) ? confirmationMs : DEFAULT_APP_SETTINGS.confirmationMs,
    cooldownMs: COOLDOWN_OPTIONS.includes(cooldownMs) ? cooldownMs : DEFAULT_APP_SETTINGS.cooldownMs,
    showFaceLandmarks: typeof value.showFaceLandmarks === "boolean" ? value.showFaceLandmarks : DEFAULT_APP_SETTINGS.showFaceLandmarks,
    showHandLandmarks: typeof value.showHandLandmarks === "boolean" ? value.showHandLandmarks : DEFAULT_APP_SETTINGS.showHandLandmarks,
  };
}

export function loadAppSettings(storage = globalThis.localStorage) {
  if (!storage) return { ...DEFAULT_APP_SETTINGS };
  try {
    return normalizeAppSettings(JSON.parse(storage.getItem(STORAGE_KEY) || "{}"));
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings, storage = globalThis.localStorage) {
  const normalized = normalizeAppSettings(settings);
  storage?.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function resetAppSettings(storage = globalThis.localStorage) {
  storage?.removeItem(STORAGE_KEY);
  return { ...DEFAULT_APP_SETTINGS };
}

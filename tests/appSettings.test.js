import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_APP_SETTINGS, loadAppSettings, normalizeAppSettings, saveAppSettings, resetAppSettings } from "../src/core/settings/appSettings.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}

test("normalizes invalid values to safe defaults", () => {
  assert.deepEqual(normalizeAppSettings({ sensitivity: 99, confirmationMs: 123, showHandLandmarks: false }), {
    ...DEFAULT_APP_SETTINGS, sensitivity: 1.5, showHandLandmarks: false,
  });
});

test("persists and resets settings", () => {
  const storage = memoryStorage();
  const saved = saveAppSettings({ ...DEFAULT_APP_SETTINGS, sensitivity: 1.25, cooldownMs: 5000 }, storage);
  assert.equal(loadAppSettings(storage).sensitivity, 1.25);
  assert.equal(loadAppSettings(storage).cooldownMs, 5000);
  assert.deepEqual(resetAppSettings(storage), { ...DEFAULT_APP_SETTINGS });
  assert.deepEqual(loadAppSettings(storage), { ...DEFAULT_APP_SETTINGS });
  assert.equal(saved.sensitivity, 1.25);
});

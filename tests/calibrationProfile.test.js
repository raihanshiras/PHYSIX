import test from "node:test";
import assert from "node:assert/strict";
import { CALIBRATION_REGIONS, createCalibrationProfile, isCalibrationProfile, createCameraKey } from "../src/core/calibration/calibrationProfile.js";

function captures(value) { return Object.fromEntries(CALIBRATION_REGIONS.map(region => [region, Array(8).fill(value)])); }
test("creates a camera-scoped profile from distinct safe and near captures", () => {
  const profile = createCalibrationProfile({ cameraKey: "cam-a", safeSamples: captures(0.42), nearSamples: captures(0.12), createdAt: 10 });
  assert.equal(isCalibrationProfile(profile), true);
  assert.ok(profile.thresholds.nose.enter > 0.12);
  assert.ok(profile.thresholds.nose.release > profile.thresholds.nose.enter);
});
test("rejects insufficient and indistinguishable captures", () => {
  assert.throws(() => createCalibrationProfile({ cameraKey: "cam-a", safeSamples: {}, nearSamples: {} }), /five/);
  assert.throws(() => createCalibrationProfile({ cameraKey: "cam-a", safeSamples: captures(0.2), nearSamples: captures(0.19) }), /distinct/);
});
test("camera keys are stable and change with device identity", () => {
  assert.equal(createCameraKey({ deviceId: "a" }), createCameraKey({ deviceId: "a" }));
  assert.notEqual(createCameraKey({ deviceId: "a" }), createCameraKey({ deviceId: "b" }));
});

import test from "node:test";
import assert from "node:assert/strict";
import { createTemporalValidator } from "../src/core/detection/temporalValidator.js";

function sample(distance, overrides = {}) {
  return {
    status: distance == null ? "NO_HAND" : "VERY_NEAR",
    closest: distance == null ? null : {
      hand: 1,
      finger: "index",
      region: "nose",
      distance,
      ...overrides,
    },
  };
}

test("a brief near-face pass does not trigger an event", () => {
  const validator = createTemporalValidator();
  assert.equal(validator.update(sample(0.12), 0).event, null);
  assert.equal(validator.update(sample(0.11), 150).event, null);
  assert.equal(validator.update(sample(0.28), 300).event, null);
  assert.equal(validator.update(sample(0.12), 450).event, null);
});

test("a sustained close approach emits one potential-touch event", () => {
  const validator = createTemporalValidator();
  assert.equal(validator.update(sample(0.12), 0).event, null);
  assert.equal(validator.update(sample(0.12), 150).event, null);
  assert.equal(validator.update(sample(0.12), 300).event, null);
  const result = validator.update(sample(0.12), 450);
  assert.equal(result.phase, "ALERT");
  assert.equal(result.event?.finger, "index");
  assert.equal(result.event?.region, "nose");
  assert.equal(validator.update(sample(0.12), 600).event, null);
});

test("changing the tracked fingertip restarts the validation window", () => {
  const validator = createTemporalValidator();
  validator.update(sample(0.12), 0);
  validator.update(sample(0.12), 150);
  validator.update(sample(0.12, { finger: "middle" }), 300);
  assert.equal(validator.update(sample(0.12, { finger: "middle" }), 450).event, null);
  assert.equal(validator.update(sample(0.12, { finger: "middle" }), 600).event, null);
  assert.ok(validator.update(sample(0.12, { finger: "middle" }), 750).event);
});

test("a long sampling gap does not count as continuous validation", () => {
  const validator = createTemporalValidator();
  validator.update(sample(0.12), 0);
  validator.update(sample(0.12), 150);
  assert.equal(validator.update(sample(0.12), 900).event, null);
  assert.equal(validator.update(sample(0.12), 1050).event, null);
});

test("uses per-region calibrated enter and release thresholds", () => {
  const validator = createTemporalValidator();
  const calibrated = { enterDistance: 0.20, releaseDistance: 0.25 };
  assert.equal(validator.update(sample(0.18, calibrated), 0).phase, "VALIDATING");
  validator.update(sample(0.19, calibrated), 150);
  validator.update(sample(0.18, calibrated), 300);
  const result = validator.update(sample(0.18, calibrated), 450);
  assert.equal(result.event?.region, "nose");
});

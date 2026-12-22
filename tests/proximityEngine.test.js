import test from "node:test";
import assert from "node:assert/strict";
import { calculateProximity } from "../src/core/proximity/proximityEngine.js";

function face() {
  const points = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  points[234] = { x: 0.2, y: 0.5 }; points[454] = { x: 0.8, y: 0.5 };
  points[10] = { x: 0.5, y: 0.2 }; points[109] = { x: 0.45, y: 0.22 }; points[338] = { x: 0.55, y: 0.22 };
  points[1] = { x: 0.5, y: 0.4 }; points[6] = { x: 0.5, y: 0.42 };
  points[425] = { x: 0.35, y: 0.5 }; points[280] = { x: 0.36, y: 0.52 }; points[346] = { x: 0.37, y: 0.48 }; points[352] = { x: 0.38, y: 0.5 };
  points[205] = { x: 0.65, y: 0.5 }; points[50] = { x: 0.64, y: 0.52 }; points[117] = { x: 0.63, y: 0.48 }; points[123] = { x: 0.62, y: 0.5 };
  points[13] = { x: 0.5, y: 0.55 }; points[14] = { x: 0.5, y: 0.57 }; points[78] = { x: 0.45, y: 0.56 }; points[308] = { x: 0.55, y: 0.56 };
  points[152] = { x: 0.5, y: 0.75 }; points[148] = { x: 0.48, y: 0.73 }; points[377] = { x: 0.52, y: 0.73 };
  return points;
}
function hand(tip) { return Array.from({ length: 21 }, (_, i) => i === 8 ? tip : { x: 0.9, y: 0.9 }); }
test("returns every fingertip-region pair, including mouth and chin", () => {
  const result = calculateProximity(face(), [hand({ x: 0.5, y: 0.56 })]);
  assert.equal(result.measurements.length, 30);
  assert.ok(result.measurements.some(item => item.region === "mouth"));
  assert.ok(result.measurements.some(item => item.region === "chin"));
});
test("normalizes distance by face width", () => {
  const f = face(), h = [hand({ x: 0.5, y: 0.4 })];
  const a = calculateProximity(f, h);
  const scaledFace = f.map(p => ({ x: 0.5 + (p.x - 0.5) * 2, y: 0.5 + (p.y - 0.5) * 2 }));
  const scaledHand = [hand({ x: 0.5, y: 0.3 })];
  const b = calculateProximity(scaledFace, scaledHand);
  assert.ok(Math.abs(a.closest.distance - b.closest.distance) < 0.0001);
});

test("higher sensitivity increases the effective near threshold", () => {
  const f = face();
  const h = [hand({ x: 0.5, y: 0.3 })];
  const normal = calculateProximity(f, h, null, 1);
  const sensitive = calculateProximity(f, h, null, 1.5);
  assert.ok(sensitive.closest.enterDistance > normal.closest.enterDistance);
  assert.equal(sensitive.measurements.length, normal.measurements.length);
});

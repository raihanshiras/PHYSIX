import { useEffect, useState } from "react";
import { calculateProximity } from "../core/proximity/proximityEngine.js";
import { createTemporalValidator } from "../core/detection/temporalValidator.js";

const UPDATE_INTERVAL_MS = 80;
const ALERT_VISIBLE_MS = 2600;
function emptyResult() {
  return { status: "NO_FACE", closest: null, measurements: [], faceWidth: null, sampleAt: 0, detection: { phase: "IDLE", progress: 0, elapsedMs: 0, cooldownRemainingMs: 0, eventCount: 0, latestEvent: null, alertVisible: false } };
}
export function useProximityEngine(visionDataRef, enabled, calibrationProfile = null) {
  const [result, setResult] = useState(emptyResult);
  useEffect(() => {
    if (!enabled) { setResult(emptyResult()); return undefined; }
    const validator = createTemporalValidator();
    let frame = 0, lastUpdate = 0, lastHandsAt = -1, cancelled = false;
    let eventCount = 0, latestEvent = null, alertUntil = 0, staleCleared = false;
    function update(now) {
      if (cancelled) return;
      if (now - lastUpdate >= UPDATE_INTERVAL_MS) {
        lastUpdate = now;
        const data = visionDataRef.current;
        const faceFresh = data.face && now - data.faceAt <= 450;
        const handsFresh = data.handsAt > 0 && now - data.handsAt <= 450;
        if (!faceFresh || !handsFresh) {
          if (!staleCleared) { validator.update({ closest: null }, now); staleCleared = true; }
          setResult(current => ({ ...current, status: faceFresh ? "NO_HAND" : "NO_FACE", closest: null, measurements: [], detection: { ...current.detection, phase: "IDLE", progress: 0, elapsedMs: 0, alertVisible: Boolean(latestEvent && now < alertUntil) } }));
        } else if (data.handsAt > lastHandsAt) {
          lastHandsAt = data.handsAt; staleCleared = false;
          const proximity = calculateProximity(data.face, data.hands, calibrationProfile);
          const validation = validator.update(proximity, now);
          if (validation.event) { eventCount += 1; latestEvent = validation.event; alertUntil = now + ALERT_VISIBLE_MS; }
          setResult({ ...proximity, sampleAt: data.handsAt, detection: { phase: validation.phase, progress: validation.progress, elapsedMs: validation.elapsedMs, cooldownRemainingMs: validation.cooldownRemainingMs, eventCount, latestEvent, alertVisible: Boolean(latestEvent && now < alertUntil) } });
        }
      }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [enabled, visionDataRef, calibrationProfile]);
  return result;
}

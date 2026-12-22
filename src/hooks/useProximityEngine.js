import { useEffect, useRef, useState } from "react";
import { calculateProximity } from "../core/proximity/proximityEngine.js";
import { createTemporalValidator } from "../core/detection/temporalValidator.js";

const UPDATE_INTERVAL_MS = 80;
const ALERT_VISIBLE_MS = 2600;

function emptyResult() {
  return {
    status: "NO_FACE", closest: null, measurements: [], faceWidth: null, regionCenters: [], sampleAt: 0,
    detection: { phase: "IDLE", progress: 0, elapsedMs: 0, cooldownRemainingMs: 0, eventCount: 0, latestEvent: null, events: [], alertVisible: false },
  };
}

export function useProximityEngine(visionDataRef, enabled, calibrationProfile = null, settings = {}) {
  const [result, setResult] = useState(emptyResult);
  const eventsRef = useRef([]);
  const sensitivity = Number.isFinite(settings.sensitivity) ? settings.sensitivity : 1;
  const confirmationMs = Number.isFinite(settings.confirmationMs) ? settings.confirmationMs : 450;
  const cooldownMs = Number.isFinite(settings.cooldownMs) ? settings.cooldownMs : 3000;

  useEffect(() => {
    if (!enabled) {
      eventsRef.current = [];
      setResult(emptyResult());
      return undefined;
    }
    const validator = createTemporalValidator({ minimumDurationMs: confirmationMs, cooldownMs });
    let frame = 0, lastUpdate = 0, lastHandsAt = -1, cancelled = false;
    let latestEvent = eventsRef.current[eventsRef.current.length - 1] ?? null;
    let alertUntil = 0, staleCleared = false;

    function update(now) {
      if (cancelled) return;
      if (now - lastUpdate >= UPDATE_INTERVAL_MS) {
        lastUpdate = now;
        const data = visionDataRef.current;
        const faceFresh = Boolean(data.face && now - data.faceAt <= 450);
        const handsFresh = data.handsAt > 0 && now - data.handsAt <= 450;
        if (!faceFresh || !handsFresh) {
          if (!staleCleared) { validator.update({ closest: null }, now); staleCleared = true; }
          setResult(current => ({
            ...current,
            status: faceFresh ? "NO_HAND" : "NO_FACE",
            closest: null, measurements: [], regionCenters: [],
            detection: {
              ...current.detection,
              phase: "IDLE", progress: 0, elapsedMs: 0,
              eventCount: eventsRef.current.length,
              latestEvent,
              events: eventsRef.current,
              alertVisible: Boolean(latestEvent && now < alertUntil),
            },
          }));
        } else if (data.handsAt > lastHandsAt) {
          lastHandsAt = data.handsAt;
          staleCleared = false;
          const proximity = calculateProximity(data.face, data.hands, calibrationProfile, sensitivity);
          const validation = validator.update(proximity, now);
          if (validation.event) {
            const event = { ...validation.event, id: "event-" + (eventsRef.current.length + 1), timestamp: Date.now() };
            eventsRef.current = [...eventsRef.current, event];
            latestEvent = event;
            alertUntil = now + ALERT_VISIBLE_MS;
          }
          setResult({
            ...proximity,
            sampleAt: data.handsAt,
            detection: {
              phase: validation.phase,
              progress: validation.progress,
              elapsedMs: validation.elapsedMs,
              cooldownRemainingMs: validation.cooldownRemainingMs,
              eventCount: eventsRef.current.length,
              latestEvent,
              events: eventsRef.current,
              alertVisible: Boolean(latestEvent && now < alertUntil),
            },
          });
        }
      }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [enabled, visionDataRef, calibrationProfile, sensitivity, confirmationMs, cooldownMs]);
  return result;
}

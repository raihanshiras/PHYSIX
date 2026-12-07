import { useEffect, useState } from "react";
import { calculateProximity } from "../core/proximity/proximityEngine.js";
import { createTemporalValidator } from "../core/detection/temporalValidator.js";

const UPDATE_INTERVAL_MS = 100;
const ALERT_VISIBLE_MS = 2600;

function emptyResult() {
  return {
    status: "NO_FACE",
    closest: null,
    measurements: [],
    faceWidth: null,
    detection: {
      phase: "IDLE",
      progress: 0,
      elapsedMs: 0,
      cooldownRemainingMs: 0,
      eventCount: 0,
      latestEvent: null,
      alertVisible: false,
    },
  };
}

export function useProximityEngine(visionDataRef, enabled) {
  const [result, setResult] = useState(emptyResult);

  useEffect(() => {
    if (!enabled) {
      setResult(emptyResult());
      return undefined;
    }

    const validator = createTemporalValidator();
    let frame = 0;
    let lastUpdate = 0;
    let cancelled = false;
    let eventCount = 0;
    let latestEvent = null;
    let alertUntil = 0;

    function update(now) {
      if (cancelled) return;

      if (now - lastUpdate >= UPDATE_INTERVAL_MS) {
        lastUpdate = now;
        const data = visionDataRef.current;
        const proximity = calculateProximity(data.face, data.hands);
        const validation = validator.update(proximity, now);

        if (validation.event) {
          eventCount += 1;
          latestEvent = validation.event;
          alertUntil = now + ALERT_VISIBLE_MS;
        }

        setResult({
          ...proximity,
          detection: {
            phase: validation.phase,
            progress: validation.progress,
            elapsedMs: validation.elapsedMs,
            cooldownRemainingMs: validation.cooldownRemainingMs,
            eventCount,
            latestEvent,
            alertVisible: Boolean(latestEvent && now < alertUntil),
          },
        });
      }

      frame = requestAnimationFrame(update);
    }

    frame = requestAnimationFrame(update);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [enabled, visionDataRef]);

  return result;
}

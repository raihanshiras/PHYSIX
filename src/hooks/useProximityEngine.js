import { useEffect, useState } from "react";
import { calculateProximity } from "../core/proximity/proximityEngine.js";

const UPDATE_INTERVAL_MS = 200;

export function useProximityEngine(visionDataRef, enabled) {
  const [result, setResult] = useState({ status: "NO_FACE", closest: null, measurements: [], faceWidth: null });
  useEffect(() => {
    if (!enabled) {
      setResult({ status: "NO_FACE", closest: null, measurements: [], faceWidth: null });
      return undefined;
    }
    let frame = 0;
    let lastUpdate = 0;
    let cancelled = false;
    function update(now) {
      if (cancelled) return;
      if (now - lastUpdate >= UPDATE_INTERVAL_MS) {
        lastUpdate = now;
        const data = visionDataRef.current;
        const next = calculateProximity(data.face, data.hands);
        setResult(current => {
          const a = current.closest, b = next.closest;
          const unchanged = current.status === next.status &&
            a?.finger === b?.finger && a?.region === b?.region &&
            (a?.distance == null ? b?.distance == null : b?.distance != null && Math.abs(a.distance - b.distance) < 0.015) &&
            current.measurements.length === next.measurements.length;
          return unchanged ? current : next;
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

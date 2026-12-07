// Temporal validation separates sustained near-face behaviour from brief pass-bys.
// These are calibration defaults, not clinically validated contact thresholds.
export const TEMPORAL_VALIDATION_DEFAULTS = Object.freeze({
  enterDistance: 0.14,
  releaseDistance: 0.20,
  minimumDurationMs: 450,
  releaseDurationMs: 650,
  cooldownMs: 3000,
  smoothingAlpha: 0.3,
  maxSampleGapMs: 450,
});

export function createTemporalValidator(options = {}) {
  const config = { ...TEMPORAL_VALIDATION_DEFAULTS, ...options };
  let candidate = null;
  let latched = false;
  let farSince = null;
  let lastEventAt = Number.NEGATIVE_INFINITY;
  let lastSampleAt = null;

  function resetCandidate() {
    candidate = null;
  }

  function cooldownRemaining(now) {
    return Math.max(0, config.cooldownMs - (now - lastEventAt));
  }

  function idleResult(now) {
    const remaining = cooldownRemaining(now);
    return {
      phase: remaining > 0 ? "COOLDOWN" : "IDLE",
      progress: 0,
      elapsedMs: 0,
      cooldownRemainingMs: remaining,
      event: null,
    };
  }

  function update(proximity, now) {
    if (!Number.isFinite(now)) now = 0;

    // A long inference/UI stall must not count as continuous evidence.
    if (lastSampleAt !== null && now - lastSampleAt > config.maxSampleGapMs) {
      resetCandidate();
    }
    lastSampleAt = now;

    const closest = proximity?.closest;
    const rawDistance = closest?.distance;
    const hasMeasurement = closest && Number.isFinite(rawDistance) && rawDistance >= 0;

    if (latched) {
      if (!hasMeasurement || rawDistance > config.releaseDistance) {
        if (farSince === null) farSince = now;
        if (now - farSince >= config.releaseDurationMs) {
          latched = false;
          farSince = null;
          resetCandidate();
          // The cooldown remains in force after the latch releases.
          return idleResult(now);
        }
      } else {
        farSince = null;
      }

      if (latched) {
        return {
          phase: "ALERT",
          progress: 100,
          elapsedMs: config.minimumDurationMs,
          cooldownRemainingMs: cooldownRemaining(now),
          event: null,
        };
      }
    }

    if (!hasMeasurement) {
      resetCandidate();
      return idleResult(now);
    }

    const key = `${closest.hand ?? "?"}:${closest.finger ?? "?"}`;
    if (!candidate || candidate.key !== key) {
      candidate = rawDistance <= config.enterDistance
        ? {
            key,
            startedAt: now,
            smoothedDistance: rawDistance,
            hand: closest.hand ?? null,
            finger: closest.finger ?? "fingertip",
            region: closest.region ?? "face",
          }
        : null;
    } else {
      candidate.smoothedDistance += config.smoothingAlpha *
        (rawDistance - candidate.smoothedDistance);
      candidate.region = closest.region ?? candidate.region;
      candidate.hand = closest.hand ?? candidate.hand;

      // Hysteresis: once a candidate starts, allow a little movement before
      // cancelling it. This avoids threshold flicker around the entry boundary.
      if (rawDistance > config.releaseDistance ||
          candidate.smoothedDistance > config.releaseDistance) {
        resetCandidate();
      }
    }

    if (!candidate) return idleResult(now);

    const elapsedMs = Math.max(0, now - candidate.startedAt);
    const progress = Math.min(100, (elapsedMs / config.minimumDurationMs) * 100);
    const remaining = cooldownRemaining(now);

    if (elapsedMs >= config.minimumDurationMs && remaining <= 0 && !latched) {
      latched = true;
      farSince = null;
      lastEventAt = now;
      const event = {
        hand: candidate.hand,
        finger: candidate.finger,
        region: candidate.region,
        distance: candidate.smoothedDistance,
        durationMs: elapsedMs,
        at: now,
      };
      resetCandidate();
      return {
        phase: "ALERT",
        progress: 100,
        elapsedMs,
        cooldownRemainingMs: config.cooldownMs,
        event,
      };
    }

    return {
      phase: remaining > 0 ? "COOLDOWN" : "VALIDATING",
      progress,
      elapsedMs,
      cooldownRemainingMs: remaining,
      event: null,
    };
  }

  return { update };
}

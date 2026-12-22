// Temporal validation detects sustained 2D proximity, not confirmed physical contact.
export const TEMPORAL_VALIDATION_DEFAULTS = Object.freeze({
  enterDistance: 0.14, releaseDistance: 0.20, minimumDurationMs: 450,
  releaseDurationMs: 650, cooldownMs: 3000, smoothingAlpha: 0.3, maxSampleGapMs: 450,
});

export function createTemporalValidator(options = {}) {
  const config = { ...TEMPORAL_VALIDATION_DEFAULTS, ...options };
  let candidate = null, latched = false, farSince = null;
  let lastEventAt = Number.NEGATIVE_INFINITY, lastSampleAt = null;

  function resetCandidate() { candidate = null; }
  function remaining(now) { return Math.max(0, config.cooldownMs - (now - lastEventAt)); }
  function idle(now) {
    const cooldownRemainingMs = remaining(now);
    return { phase: cooldownRemainingMs > 0 ? "COOLDOWN" : "IDLE", progress: 0, elapsedMs: 0, cooldownRemainingMs, event: null };
  }

  function update(proximity, now) {
    if (!Number.isFinite(now)) return idle(0);
    if (lastSampleAt !== null && (now <= lastSampleAt || now - lastSampleAt > config.maxSampleGapMs)) resetCandidate();
    lastSampleAt = now;
    const closest = proximity?.closest;
    const distance = closest?.distance;
    const enterDistance = Number.isFinite(closest?.enterDistance) ? closest.enterDistance : config.enterDistance;
    const releaseDistance = Number.isFinite(closest?.releaseDistance) ? closest.releaseDistance : config.releaseDistance;
    const valid = closest && Number.isFinite(distance) && distance >= 0;
    if (latched) {
      if (!valid || distance > releaseDistance) {
        if (farSince === null) farSince = now;
        if (now - farSince >= config.releaseDurationMs) {
          latched = false; farSince = null; resetCandidate();
          return idle(now);
        }
      } else farSince = null;
      if (latched) return { phase: "ALERT", progress: 100, elapsedMs: config.minimumDurationMs, cooldownRemainingMs: remaining(now), event: null };
    }
    if (!valid) { resetCandidate(); return idle(now); }

    const key = [closest.hand ?? "?", closest.finger ?? "?"].join(":");
    if (!candidate || candidate.key !== key) {
      candidate = distance <= enterDistance ? {
        key, startedAt: now, smoothedDistance: distance,
        hand: closest.hand ?? null, finger: closest.finger ?? "fingertip",
        region: closest.region ?? "face",
      } : null;
    } else {
      candidate.smoothedDistance += config.smoothingAlpha * (distance - candidate.smoothedDistance);
      // Do not silently carry a timer across a different facial region.
      if (closest.region && candidate.region !== closest.region) {
        candidate = distance <= config.enterDistance ? {
          key, startedAt: now, smoothedDistance: distance,
          hand: closest.hand ?? null, finger: closest.finger ?? "fingertip", region: closest.region,
        } : null;
      } else if (distance > config.releaseDistance || candidate.smoothedDistance > releaseDistance) resetCandidate();
    }
    if (!candidate) return idle(now);
    const elapsedMs = Math.max(0, now - candidate.startedAt);
    const progress = Math.min(100, elapsedMs / config.minimumDurationMs * 100);
    const cooldownRemainingMs = remaining(now);
    if (elapsedMs >= config.minimumDurationMs && cooldownRemainingMs <= 0 && !latched) {
      latched = true; farSince = null; lastEventAt = now;
      const event = { hand: candidate.hand, finger: candidate.finger, region: candidate.region, distance: candidate.smoothedDistance, durationMs: elapsedMs, at: now };
      resetCandidate();
      return { phase: "ALERT", progress: 100, elapsedMs, cooldownRemainingMs: config.cooldownMs, event };
    }
    return { phase: cooldownRemainingMs > 0 ? "COOLDOWN" : "VALIDATING", progress, elapsedMs, cooldownRemainingMs, event: null };
  }
  return { update };
}

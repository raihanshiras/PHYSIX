import { useEffect, useRef, useState } from "react";
import { CALIBRATION_REGIONS, createCalibrationProfile } from "../core/calibration/calibrationProfile.js";
import "./CalibrationWizard.css";

const BASELINE_REQUIRED = 12;
const APPROACH_REQUIRED = 10;
const BASELINE_MIN_DISTANCE = 0.28;
const APPROACH_MAX_DISTANCE = 0.24;

function regionDistances(measurements) {
  return Object.fromEntries(CALIBRATION_REGIONS.map(region => {
    const values = measurements.filter(item => item.region === region && Number.isFinite(item.distance));
    values.sort((a, b) => a.distance - b.distance);
    return [region, values];
  }));
}

function isStable(values, maxRange = 0.12) {
  if (values.length < 5) return false;
  const numbers = values.map(item => typeof item === "number" ? item : item.distance);
  return Math.max(...numbers) - Math.min(...numbers) <= maxRange;
}

export function CalibrationWizard({ cameraKey, measurements = [], sampleAt = 0, onComplete, onCancel }) {
  const [stage, setStage] = useState("baseline");
  const [regionIndex, setRegionIndex] = useState(0);
  const [baselineCount, setBaselineCount] = useState(0);
  const [regionCount, setRegionCount] = useState(0);
  const [message, setMessage] = useState("Keep your face centred and both hands visible, away from your face.");
  const [error, setError] = useState("");
  const lastFrameAt = useRef(0);
  const baselineFrames = useRef([]);
  const approachFrames = useRef([]);
  const safeSamples = useRef({});
  const nearSamples = useRef({});
  const candidateKey = useRef(null);
  const region = CALIBRATION_REGIONS[regionIndex];

  useEffect(() => {
    if (!sampleAt || sampleAt <= lastFrameAt.current) return;
    lastFrameAt.current = sampleAt;
    const byRegion = regionDistances(measurements);
    if (CALIBRATION_REGIONS.some(name => !byRegion[name].length)) {
      setMessage("Keep your face and at least one hand visible in the camera.");
      if (stage === "baseline") baselineFrames.current = [];
      else approachFrames.current = [];
      return;
    }

    if (stage === "baseline") {
      const frame = Object.fromEntries(CALIBRATION_REGIONS.map(name => [name, byRegion[name][0].distance]));
      const handsAway = Object.values(frame).every(distance => distance >= BASELINE_MIN_DISTANCE);
      if (!handsAway) {
        baselineFrames.current = [];
        setBaselineCount(0);
        setMessage("Move both hands away from your face. Hold still while Habitat learns your resting range.");
        return;
      }
      baselineFrames.current.push(frame);
      if (baselineFrames.current.length > BASELINE_REQUIRED) baselineFrames.current.shift();
      setBaselineCount(baselineFrames.current.length);
      setMessage("Good. Keep your hands away and hold still…");
      if (baselineFrames.current.length === BASELINE_REQUIRED) {
        safeSamples.current = Object.fromEntries(CALIBRATION_REGIONS.map(name => [name, baselineFrames.current.map(frame => frame[name])]));
        setStage("approach");
        setRegionIndex(0);
        setRegionCount(0);
        approachFrames.current = [];
        candidateKey.current = null;
        setMessage("Resting range captured. Now follow the highlighted face-region prompts.");
      }
      return;
    }

    if (stage !== "approach") return;
    const candidates = byRegion[region];
    const closest = candidates[0];
    if (!closest || closest.distance > APPROACH_MAX_DISTANCE) {
      approachFrames.current = [];
      candidateKey.current = null;
      setRegionCount(0);
      setMessage(`Slowly bring one fingertip close to your ${region}. Stop just before touching your skin, and hold still.`);
      return;
    }
    const key = `${closest.hand}:${closest.finger}`;
    if (candidateKey.current && candidateKey.current !== key) approachFrames.current = [];
    candidateKey.current = key;
    approachFrames.current.push({ distance: closest.distance, hand: closest.hand, finger: closest.finger });
    if (approachFrames.current.length > APPROACH_REQUIRED) approachFrames.current.shift();
    setRegionCount(approachFrames.current.length);
    setMessage(`Good position for your ${region}. Hold it steady…`);
    if (approachFrames.current.length === APPROACH_REQUIRED) {
      if (!isStable(approachFrames.current, 0.12)) {
        approachFrames.current = [];
        setRegionCount(0);
        setMessage(`Movement detected. Bring your fingertip near your ${region} again and hold it steady.`);
        return;
      }
      nearSamples.current[region] = approachFrames.current.map(item => item.distance);
      approachFrames.current = [];
      candidateKey.current = null;
      if (regionIndex === CALIBRATION_REGIONS.length - 1) {
        try {
          const profile = createCalibrationProfile({ cameraKey, safeSamples: safeSamples.current, nearSamples: nearSamples.current });
          setStage("complete");
          setMessage("Calibration complete. Your camera profile has been saved.");
          onComplete(profile);
        } catch (e) {
          setError(e.message);
          setMessage("Calibration measurements need another pass.");
        }
      } else {
        const nextIndex = regionIndex + 1;
        setRegionIndex(nextIndex);
        setRegionCount(0);
        setMessage(`Captured ${region}. Next: bring one fingertip close to your ${CALIBRATION_REGIONS[nextIndex]} and hold still.`);
      }
    }
  }, [sampleAt, measurements, stage, region, regionIndex, cameraKey, onComplete]);

  const total = CALIBRATION_REGIONS.length + 1;
  const completed = stage === "baseline" ? 0 : stage === "complete" ? total : regionIndex + 1;
  const progress = stage === "baseline" ? Math.round(baselineCount / BASELINE_REQUIRED * 100 / total) : stage === "complete" ? 100 : Math.round(((completed + regionCount / APPROACH_REQUIRED) / total) * 100);
  const instruction = stage === "baseline"
    ? "Step 1 · Resting position"
    : stage === "complete" ? "Calibration saved" : `Step ${regionIndex + 2} · ${region}`;

  return <section className="calibration-panel" aria-labelledby="calibration-title">
    <div className="calibration-head">
      <div><span className="calibration-kicker">AUTOMATIC CAMERA SETUP</span><h3 id="calibration-title">Follow the live prompts</h3></div>
      <button type="button" className="calibration-close" onClick={onCancel} aria-label="Close calibration">×</button>
    </div>
    <div className="calibration-step">{instruction}</div>
    <p className="calibration-instruction">{message}</p>
    <div className="calibration-progress"><span style={{ width: progress + "%" }} /></div>
    <div className="calibration-progress-meta"><span>{stage === "baseline" ? `${baselineCount}/${BASELINE_REQUIRED} stable frames` : stage === "complete" ? "All regions captured" : `${regionCount}/${APPROACH_REQUIRED} stable frames`}</span><strong>{progress}%</strong></div>
    <div className="calibration-region-list">{CALIBRATION_REGIONS.map((name, index) => <span key={name} className={stage === "approach" && index === regionIndex ? "current" : (stage === "approach" && index < regionIndex) || stage === "complete" ? "done" : ""}>{name}</span>)}</div>
    {error && <div className="calibration-error" role="alert">{error}</div>}
    <small>No photos or video are stored. Habitat collects landmark measurements locally. Keep your fingertip just in front of your skin; this estimates proximity, not physical contact.</small>
    {stage === "complete" && <div className="calibration-success">Camera calibration saved successfully.</div>}
  </section>;
}

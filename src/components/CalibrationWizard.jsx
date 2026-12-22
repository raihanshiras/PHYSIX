import { useMemo, useState } from "react";
import { CALIBRATION_REGIONS, createCalibrationProfile } from "../core/calibration/calibrationProfile.js";
import "./CalibrationWizard.css";

const REQUIRED = 5;
export function CalibrationWizard({ cameraKey, measurements, onComplete, onCancel }) {
  const [phase, setPhase] = useState("safe");
  const [safeSamples, setSafeSamples] = useState([]);
  const [nearSamples, setNearSamples] = useState([]);
  const [error, setError] = useState("");
  const counts = useMemo(() => {
    const count = samples => Object.fromEntries(CALIBRATION_REGIONS.map(region => [region, samples.filter(s => Number.isFinite(s[region])).length]));
    return { safe: count(safeSamples), near: count(nearSamples) };
  }, [safeSamples, nearSamples]);
  const capture = () => {
    const sample = {};
    for (const region of CALIBRATION_REGIONS) {
      const values = measurements.filter(item => item.region === region && Number.isFinite(item.distance)).map(item => item.distance);
      if (!values.length) { setError("No fingertip measurements are available. Keep your face and hand visible."); return; }
      sample[region] = Math.min(...values);
    }
    if (phase === "safe") setSafeSamples(current => [...current, sample]);
    else setNearSamples(current => [...current, sample]);
    setError("");
  };
  const finish = () => {
    try {
      const safe = Object.fromEntries(CALIBRATION_REGIONS.map(region => [region, safeSamples.map(s => s[region])]));
      const near = Object.fromEntries(CALIBRATION_REGIONS.map(region => [region, nearSamples.map(s => s[region])]));
      onComplete(createCalibrationProfile({ cameraKey, safeSamples: safe, nearSamples: near }));
    } catch (e) { setError(e.message); }
  };
  return <section className="calibration-panel" aria-labelledby="calibration-title">
    <div className="calibration-head"><div><span className="calibration-kicker">PERSONAL SETUP</span><h3 id="calibration-title">Calibrate your camera</h3></div><button type="button" className="calibration-close" onClick={onCancel} aria-label="Close calibration">×</button></div>
    <p>Keep your face and one hand visible. Capture five samples with your hand comfortably away from your face, then five while bringing a fingertip close without touching your skin. This adjusts image-distance thresholds; it cannot verify physical contact.</p>
    <div className="calibration-phases">
      <button type="button" className={phase === "safe" ? "selected" : ""} onClick={() => setPhase("safe")}>1. Resting distance <b>{safeSamples.length}/{REQUIRED}</b></button>
      <button type="button" className={phase === "near" ? "selected" : ""} onClick={() => setPhase("near")}>2. Close approach <b>{nearSamples.length}/{REQUIRED}</b></button>
    </div>
    <div className="calibration-region-grid">{CALIBRATION_REGIONS.map(region => <div key={region}><span>{region}</span><b>{counts[phase][region]}/{REQUIRED}</b></div>)}</div>
    {error && <div className="calibration-error" role="alert">{error}</div>}
    <div className="calibration-actions"><button type="button" className="calibration-capture" onClick={capture}>Capture {phase === "safe" ? "resting" : "close"} sample</button><button type="button" className="calibration-finish" disabled={safeSamples.length < REQUIRED || nearSamples.length < REQUIRED} onClick={finish}>Save calibration</button></div>
    <small>Capture five separate samples per phase. Reposition naturally between captures. Profiles are stored locally for this camera.</small>
  </section>;
}

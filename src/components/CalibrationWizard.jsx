import { useMemo, useRef, useState } from "react";
import { CALIBRATION_REGIONS, createCalibrationProfile } from "../core/calibration/calibrationProfile.js";
import "./CalibrationWizard.css";

const REQUIRED = 5;
export function CalibrationWizard({ cameraKey, measurements, sampleAt = 0, onComplete, onCancel }) {
  const lastCaptureAt = useRef(-Infinity);
  const [phase, setPhase] = useState("safe");
  const [region, setRegion] = useState(CALIBRATION_REGIONS[0]);
  const [safeSamples, setSafeSamples] = useState([]);
  const [nearSamples, setNearSamples] = useState([]);
  const [error, setError] = useState("");
  const samples = phase === "safe" ? safeSamples : nearSamples;
  const canCapture = sampleAt > 0 && sampleAt - lastCaptureAt.current >= 250;
  const counts = useMemo(() => Object.fromEntries(CALIBRATION_REGIONS.map(name => [name, {
    safe: safeSamples.filter(item => item.region === name).length,
    near: nearSamples.filter(item => item.region === name).length,
  }])), [safeSamples, nearSamples]);
  const capture = () => {
    if (!canCapture) return;
    const values = measurements.filter(item => item.region === region && Number.isFinite(item.distance)).map(item => item.distance);
    if (!values.length) { setError("No fingertip measurement for this region. Keep your face and hand visible."); return; }
    const sample = { region, distance: Math.min(...values) };
    lastCaptureAt.current = sampleAt;
    if (phase === "safe") setSafeSamples(current => [...current, sample]);
    else setNearSamples(current => [...current, sample]);
    setError("");
  };
  const finish = () => {
    try {
      const safe = Object.fromEntries(CALIBRATION_REGIONS.map(name => [name, safeSamples.filter(item => item.region === name).map(item => item.distance)]));
      const near = Object.fromEntries(CALIBRATION_REGIONS.map(name => [name, nearSamples.filter(item => item.region === name).map(item => item.distance)]));
      onComplete(createCalibrationProfile({ cameraKey, safeSamples: safe, nearSamples: near }));
    } catch (e) { setError(e.message); }
  };
  const complete = CALIBRATION_REGIONS.every(name => counts[name].safe >= REQUIRED && counts[name].near >= REQUIRED);
  return <section className="calibration-panel" aria-labelledby="calibration-title">
    <div className="calibration-head"><div><span className="calibration-kicker">PERSONAL SETUP</span><h3 id="calibration-title">Calibrate your camera</h3></div><button type="button" className="calibration-close" onClick={onCancel} aria-label="Close calibration">×</button></div>
    <p>Select a face region. Capture five samples with your fingertip comfortably away from it, then five with your fingertip close without touching your skin. Repeat for every region.</p>
    <div className="calibration-phases">
      <button type="button" className={phase === "safe" ? "selected" : ""} onClick={() => setPhase("safe")}>1. Resting distance</button>
      <button type="button" className={phase === "near" ? "selected" : ""} onClick={() => setPhase("near")}>2. Close approach</button>
    </div>
    <div className="calibration-region-grid">{CALIBRATION_REGIONS.map(name => <button type="button" key={name} className={region === name ? "active-region" : ""} onClick={() => setRegion(name)}><span>{name}</span><b>{counts[name].safe}/{REQUIRED} · {counts[name].near}/{REQUIRED}</b></button>)}</div>
    <div className="calibration-current">Selected: <strong>{region}</strong> · {samples.filter(item => item.region === region).length}/{REQUIRED} {phase === "safe" ? "resting" : "close"} samples</div>
    {error && <div className="calibration-error" role="alert">{error}</div>}
    <div className="calibration-actions"><button type="button" className="calibration-capture" disabled={!canCapture || samples.filter(item => item.region === region).length >= REQUIRED} onClick={capture}>Capture {phase === "safe" ? "resting" : "close"} sample</button><button type="button" className="calibration-finish" disabled={!complete} onClick={finish}>Save calibration</button></div>
    <small>Profiles are stored locally for this camera. The estimate cannot verify physical skin contact.</small>
  </section>;
}

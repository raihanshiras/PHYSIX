import { useEffect, useRef, useState } from "react";
import { CalibrationWizard } from "./components/CalibrationWizard.jsx";
import { createCameraKey, loadCalibrationProfile, saveCalibrationProfile } from "./core/calibration/calibrationProfile.js";
import { useCamera } from "./hooks/useCamera.js";
import { useFaceLandmarker } from "./hooks/useFaceLandmarker.js";
import { useHandLandmarker } from "./hooks/useHandLandmarker.js";
import { useProximityEngine } from "./hooks/useProximityEngine.js";
import "./App.css";

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M7 23V9h4.5v5.1c1.3-3.1 3.7-5.1 7.4-5.1 5 0 7.1 3.1 7.1 8v6h-4.5v-5.7c0-3.1-1.2-4.7-3.8-4.7-3.1 0-6.2 2.4-6.2 6.3V23H7Z" fill="currentColor"/><circle cx="24.8" cy="7.2" r="2.2" fill="currentColor"/></svg></div>;
}
function CameraGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h7A2.5 2.5 0 0 1 16 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" strokeWidth="1.6"/><path d="m16 9 4-2v10l-4-2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>;
}
function ShieldGlyph() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5 19 6v5.3c0 4.3-2.8 7.6-7 9.2-4.2-1.6-7-4.9-7-9.2V6l7-2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const handCanvasRef = useRef(null);
  const visionDataRef = useRef({ face: null, faceAt: 0, hands: [], handsAt: 0 });
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [cameraKey, setCameraKey] = useState("");
  const [calibrationProfile, setCalibrationProfile] = useState(null);
  const faceResultsRef = useRef(null);
  const handResultsRef = useRef(null);
  faceResultsRef.current = (landmarks, at = performance.now()) => { visionDataRef.current.face = landmarks; visionDataRef.current.faceAt = at; };
  handResultsRef.current = (landmarks, at = performance.now()) => { visionDataRef.current.hands = landmarks; visionDataRef.current.handsAt = at; };
  const { status, error, start, stop } = useCamera(videoRef);
  const isActive = status === "active";
  const isStarting = status === "starting";
  const face = useFaceLandmarker(videoRef, canvasRef, isActive, faceResultsRef);
  const hands = useHandLandmarker(videoRef, handCanvasRef, isActive, handResultsRef);
  const proximity = useProximityEngine(visionDataRef, isActive, calibrationProfile);

  useEffect(() => {
    if (!isActive) { setCameraKey(""); setCalibrationProfile(null); setCalibrationOpen(false); return; }
    const track = videoRef.current?.srcObject?.getVideoTracks?.()[0];
    if (!track) return;
    const key = createCameraKey(track.getSettings?.() ?? {}, track.label);
    setCameraKey(key);
    setCalibrationProfile(loadCalibrationProfile(key));
  }, [isActive]);

  function completeCalibration(profile) {
    try { saveCalibrationProfile(profile); setCalibrationProfile(profile); setCalibrationOpen(false); }
    catch (error) { console.error("Could not save calibration:", error); }
  }

  const handLabel = hands.status === "loading" ? "Loading model…" : hands.status === "recovering" ? "Recovering tracker…" : hands.status === "error" ? "Unavailable" : hands.status === "ready" ? (hands.count ? `${hands.count} ${hands.count === 1 ? "hand" : "hands"} tracked` : "Searching…") : "Off";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><BrandMark /><div><div className="brand-name">habitat<span>.</span></div><div className="brand-caption">MINDFUL BY DESIGN</div></div></div>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#monitor"><span className="nav-icon"><CameraGlyph /></span><span>Monitor</span><span className="nav-indicator" /></a>
          <a className="nav-item disabled" href="#activity" aria-disabled="true" title="Available in a future update"><span className="nav-icon"><span className="activity-glyph">⌁</span></span><span>Activity</span><span className="nav-soon">SOON</span></a>
        </nav>
        <div className="sidebar-bottom"><div className="privacy-mini-icon"><ShieldGlyph /></div><div><div className="privacy-mini-title">Your space stays yours.</div><div className="privacy-mini-copy">Camera processing stays on this device.</div></div></div>
      </aside>

      <main className="main-area" id="monitor">
        <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>Monitor</strong></div><div className="topbar-right"><span className="local-pill"><span className="local-dot" /> LOCAL SESSION</span><div className="avatar">H</div></div></header>
        <div className="page-content">
          <section className="page-heading"><div><div className="eyebrow">YOUR PERSONAL AWARENESS SPACE</div><h1>A little more <em>aware.</em></h1><p className="page-subtitle">Build awareness of the small habits that happen without thinking.</p></div><div className="date-note"><span className="date-note-dot" /> PRIVATE BY DEFAULT</div></section>

          <section className="monitor-layout">
            <div className="camera-column">
              <div className="section-heading"><div><div className="section-kicker">01 / LIVE INPUT</div><h2>Camera monitor</h2></div><div className={"status-pill " + (isActive ? "status-live" : "status-idle")}><span className="status-dot" />{isActive ? "CAMERA ACTIVE" : isStarting ? "CONNECTING" : "STANDBY"}</div></div>

              <div className={"camera-card " + (isActive ? "camera-card-active" : "")}>
                <div className="camera-topline"><div className="camera-source"><span className="source-indicator" /> FRONT CAMERA <span className="source-divider">/</span> DEVICE INPUT</div><div className="camera-resolution">{isActive ? "LIVE FEED" : "NO SIGNAL"}</div></div>
                <div className="camera-stage">
                  <video ref={videoRef} className={"camera-video " + (isActive ? "visible" : "")} autoPlay playsInline muted />
                  <canvas ref={canvasRef} className={"face-landmark-canvas " + (isActive && face.status === "ready" ? "visible" : "")} aria-hidden="true" />
                  <canvas ref={handCanvasRef} className={"hand-landmark-canvas " + (isActive && hands.status === "ready" ? "visible" : "")} aria-hidden="true" />
                  {!isActive && <div className="camera-placeholder"><div className="placeholder-orbit orbit-one" /><div className="placeholder-orbit orbit-two" /><div className="placeholder-icon"><CameraGlyph /></div><div className="placeholder-title">{isStarting ? "Connecting to camera" : "Your camera, when you're ready."}</div><div className="placeholder-copy">{isStarting ? "Waiting for device permission…" : "Start a private session. Nothing is recorded or uploaded."}</div></div>}
                  {isActive && <div className="camera-overlay" aria-hidden="true"><span className="corner corner-tl" /><span className="corner corner-tr" /><span className="corner corner-bl" /><span className="corner corner-br" /><span className="scan-label">{face.status === "loading" || hands.status === "loading" ? "LOADING VISION MODELS" : face.status === "error" || hands.status === "error" ? "VISION ENGINE ERROR" : face.detected ? `FACE DETECTED · ${hands.count} ${hands.count === 1 ? "HAND" : "HANDS"}` : "SEARCHING FOR FACE"}</span></div>}
                  <div className="camera-local-tag"><ShieldGlyph /> ON-DEVICE ONLY</div>
                </div>
                <div className="camera-controls"><div className="camera-control-note"><span className={"control-state-dot " + (isActive ? "control-state-on" : "")} /><span>{isActive ? "Camera stream is running locally" : "Camera is off"}</span></div>{isActive ? <button className="primary-button stop-button" onClick={stop} type="button"><span className="stop-square" /> Stop camera</button> : <button className="primary-button" onClick={start} disabled={isStarting} type="button"><CameraGlyph /> {isStarting ? "Starting camera…" : "Start camera"}</button>}</div>
                {error && <div className="camera-error" role="alert"><strong>Camera unavailable</strong><span>{error}</span></div>}
                {(face.status === "error" || hands.status === "error" || hands.status === "recovering") && <div className="camera-error" role="status"><strong>{hands.status === "recovering" ? "Restoring hand tracking" : "Vision engine unavailable"}</strong><span>{face.status === "error" ? face.error : hands.error}</span></div>}
              </div>

              <div className="notice-row"><div className="notice-icon"><ShieldGlyph /></div><p><strong>Your privacy comes first.</strong> Habitat only accesses your camera after you start it. Face and hand landmark inference runs locally. Video is not recorded, stored, or transmitted.</p></div>
            </div>

            <aside className="insights-column">
              <div className="section-heading side-heading"><div><div className="section-kicker">02 / SESSION</div><h2>At a glance</h2></div></div>
              <div className="insight-card session-card"><div className="insight-card-top"><span className="insight-label">MONITORING STATUS</span><span className="tiny-ring" /></div><div className="session-status">{!isActive ? "Not started" : face.status === "loading" || hands.status === "loading" ? "Loading models" : face.status === "error" || hands.status === "error" ? "Vision engine error" : face.detected ? "Face detected" : "Looking for face"}</div><p className="insight-description">{isActive ? (face.status === "error" ? face.error : hands.status === "error" ? hands.error : face.detected ? "Face and hand landmarks are processed locally." : "Vision engines are active and searching for landmarks.") : "Start your camera when you're ready to begin."}</p><div className="session-progress"><span style={{ width: !isActive ? "0%" : face.status === "ready" && hands.status === "ready" ? "100%" : "55%" }} /></div><div className="progress-caption"><span>SETUP</span><span>{!isActive ? "NOT STARTED" : face.status === "ready" && hands.status === "ready" ? "3 OF 3" : "2 OF 3"}</span></div></div>

              <div className="insight-card"><div className="insight-label">DETECTION ENGINE</div><div className="engine-row"><div className="engine-icon face-icon">◎</div><div className="engine-copy"><strong>Face landmarks</strong><span>{face.status === "ready" ? (face.detected ? "Face detected" : "Searching…") : face.status === "loading" ? "Loading model…" : face.status === "error" ? "Unavailable" : "Off"}</span></div><span className={"engine-badge " + (face.status === "ready" ? "engine-badge-ready" : "")}>{face.status === "ready" ? "LIVE" : face.status === "error" ? "ERROR" : face.status === "loading" ? "LOAD" : "NEXT"}</span></div><div className="engine-divider" /><div className="engine-row"><div className="engine-icon hand-icon">⌁</div><div className="engine-copy"><strong>Hand landmarks</strong><span>{handLabel}</span></div><span className={"engine-badge " + (hands.status === "ready" ? "engine-badge-ready" : "")}>{hands.status === "ready" ? "LIVE" : hands.status === "recovering" ? "RETRY" : hands.status === "error" ? "ERROR" : hands.status === "loading" ? "LOAD" : "NEXT"}</span></div></div>

              <div className="insight-card proximity-card">
                <div className="activity-head"><div className="insight-label">HAND / FACE PROXIMITY</div><span className={"proximity-state state-" + proximity.status.toLowerCase()}>{proximity.status.replace("_", " ")}</span></div>
                <div className="calibration-status"><span>{calibrationProfile ? "CAMERA CALIBRATED" : "DEFAULT THRESHOLDS"}</span><button type="button" onClick={() => setCalibrationOpen(value => !value)} disabled={!isActive || proximity.measurements.length === 0}>{calibrationProfile ? "Recalibrate" : "Calibrate"}</button></div>
                {calibrationOpen && <CalibrationWizard cameraKey={cameraKey} measurements={proximity.measurements} sampleAt={proximity.sampleAt} onComplete={completeCalibration} onCancel={() => setCalibrationOpen(false)} />}
                {proximity.closest ? <>
                  <div className="proximity-primary"><strong>{proximity.closest.finger}</strong><span>closest to</span><strong>{proximity.closest.region}</strong></div>
                  <div className="proximity-distance">{proximity.closest.distance.toFixed(2)} <span>× face width</span></div>
                  <div className="proximity-meter"><span style={{ width: Math.max(3, Math.min(100, (1 - proximity.closest.distance / 0.7) * 100)) + "%" }} /></div>
                  <div className="proximity-foot"><span>HAND {proximity.closest.hand}</span><span>{proximity.measurements.length} FINGERTIPS CHECKED</span></div>
                </> : <div className="proximity-empty">{proximity.status === "NO_FACE" ? "Waiting for a face and hand landmarks." : "Face detected. Bring a fingertip into view to measure proximity."}</div>}
                <div className="proximity-disclaimer">Experimental 2D estimate · not proof of physical contact</div>
                {proximity.detection.alertVisible && proximity.detection.latestEvent && <div className="potential-touch-alert" role="alert">
                  <strong>Potential face touch detected</strong>
                  <span>{proximity.detection.latestEvent.finger} finger · {proximity.detection.latestEvent.region} · hand {proximity.detection.latestEvent.hand}</span>
                  <small>Close proximity was sustained. This is an estimate, not confirmed skin contact.</small>
                </div>}
                <div className="validation-panel" aria-live="polite">
                  <div className="validation-heading">
                    <span className="insight-label">TEMPORAL VALIDATION</span>
                    <span className={"validation-phase phase-" + proximity.detection.phase.toLowerCase()}>{proximity.detection.phase.replace("_", " ")}</span>
                  </div>
                  {proximity.detection.phase === "VALIDATING" || proximity.detection.phase === "COOLDOWN" ? <>
                    <div className="validation-track"><span style={{ width: proximity.detection.progress + "%" }} /></div>
                    <div className="validation-caption">
                      <span>{proximity.detection.phase === "VALIDATING" ? "Checking sustained proximity" : "Cooldown · validation continues"}</span>
                      <span>{Math.min(100, Math.round(proximity.detection.progress))}%</span>
                    </div>
                  </> : <div className="validation-hint">{proximity.detection.phase === "ALERT" ? "Potential touch latched. Move your hand away to re-arm detection." : "A sustained close approach is required before an alert appears."}</div>}
                  <div className="validation-foot">450 ms confirmation · 3 s alert cooldown</div>
                </div>
              </div>
              <div className="insight-card activity-card" id="activity"><div className="activity-head"><div className="insight-label">TODAY'S ACTIVITY</div><span className="activity-period">TODAY</span></div><div className="activity-empty"><div className="activity-empty-mark">{proximity.detection.eventCount}</div><div><strong>{proximity.detection.eventCount ? "Potential touches detected" : "No potential touches yet"}</strong><span>{proximity.detection.eventCount ? "Events validated during this camera session. They are not saved after the session ends." : "Habitat waits for sustained close proximity before showing a visual alert."}</span></div></div><div className="activity-footer"><span>SESSION EVENTS</span><span>{hands.status === "ready" ? "LIVE · UP TO 2 HANDS" : "INITIALIZING"}</span></div></div>
            </aside>
          </section>
          <footer className="page-footer"><span>HABITAT <b>·</b> EARLY ACCESS BUILD</span><span>MADE FOR A MORE MINDFUL EVERYDAY <span className="footer-spark">✳</span></span></footer>
        </div>
      </main>
    </div>
  );
}
export default App;

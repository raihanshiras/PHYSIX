import { useCallback, useEffect, useRef, useState } from "react";
import { CalibrationWizard } from "./components/CalibrationWizard.jsx";
import { createCameraKey, loadCalibrationProfile, removeCalibrationProfile, saveCalibrationProfile } from "./core/calibration/calibrationProfile.js";
import { loadAppSettings, resetAppSettings, saveAppSettings } from "./core/settings/appSettings.js";
import { PROXIMITY_THRESHOLDS } from "./core/proximity/proximityEngine.js";
import { useCamera } from "./hooks/useCamera.js";
import { useFaceLandmarker } from "./hooks/useFaceLandmarker.js";
import { useHandLandmarker } from "./hooks/useHandLandmarker.js";
import { useProximityEngine } from "./hooks/useProximityEngine.js";
import "./App.css";

const NAV_ITEMS = [{ id: "monitor", label: "Monitor", icon: "◉" }, { id: "activity", label: "Activity", icon: "⌁" }, { id: "settings", label: "Settings", icon: "⚙" }];

function BrandMark() {
  return <div className="brand-lockup"><span className="brand-symbol" aria-hidden="true">h.</span><span className="brand-copy"><strong>Habitat</strong><small>MINDFUL BY DESIGN</small></span></div>;
}
function CameraIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></svg>;
}
function ShieldIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.5-2.8 7.7-7 10-4.2-2.3-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>;
}
function HandIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11 4.5a1.5 1.5 0 0 1 3 0V11 6a1.5 1.5 0 0 1 3 0v7.5l.8-1.4a1.8 1.8 0 0 1 3.2 1.5l-2.2 6A3.5 3.5 0 0 1 14.5 22h-2a5 5 0 0 1-4.2-2.3L4 14.8a1.8 1.8 0 0 1 2.8-2.2L8 14" /></svg>;
}
function getMonitorStatus(proximity) {
  if (proximity.detection.phase === "ALERT") return { label: "Potential touch", detail: "A close approach was sustained", tone: "danger" };
  if (proximity.status === "VERY_NEAR") return { label: "Very close", detail: "A fingertip is extremely close to a facial region", tone: "warning" };
  if (proximity.status === "NEAR_FACE") return { label: "Near face", detail: "A fingertip is within the near range", tone: "warning" };
  if (proximity.status === "APPROACHING") return { label: "Approaching", detail: "A hand is moving into the face area", tone: "approach" };
  if (proximity.status === "NO_FACE") return { label: "Waiting", detail: "Move into view of your camera", tone: "neutral" };
  if (proximity.status === "NO_HAND") return { label: "Safe", detail: "No hand is currently near your face", tone: "safe" };
  return { label: "Safe", detail: "No close hand-to-face movement detected", tone: "safe" };
}
function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0m";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours) return hours + "h " + minutes + "m";
  if (minutes) return minutes + "m";
  return seconds + "s";
}
function formatTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(timestamp);
}

function SessionTimeline({ events, now }) {
  const windowMs = 60 * 60 * 1000;
  const bucketMs = windowMs / 8;
  const start = now - windowMs;
  const bins = Array.from({ length: 8 }, () => 0);
  events.forEach(event => {
    if (event.timestamp < start || event.timestamp > now) return;
    const index = Math.min(7, Math.floor((event.timestamp - start) / bucketMs));
    bins[index] += 1;
  });
  const max = Math.max(1, ...bins);
  return <div className="chart-wrap">
    <div className="chart-legend"><span><i /> Potential touches</span><small>Last 60 minutes · session only</small></div>
    <svg className="timeline-chart" viewBox="0 0 720 210" role="img" aria-label="Potential touches in the last hour">
      {[40, 90, 140, 190].map(y => <line key={y} x1="34" x2="704" y1={y} y2={y} className="chart-grid" />)}
      {bins.map((count, index) => {
        const height = count ? 150 * count / max : 3;
        const label = index === 0 ? "-60m" : "-" + (60 - (index + 1) * 7.5) + "m";
        return <g key={index}><rect x={48 + index * 82} y={190 - height} width="42" height={height} rx="7" className={count ? "chart-bar chart-bar-active" : "chart-bar"} /><text x={69 + index * 82} y="207" textAnchor="middle" className="chart-label">{label}</text></g>;
      })}
    </svg>
    {!events.length && <div className="chart-empty">No potential touches recorded in this session yet.</div>}
  </div>;
}

function ActivityPage({ proximity, face, hands, calibrationProfile, sessionStartedAt, now, isActive }) {
  const events = proximity.detection.events;
  const regions = ["forehead", "nose", "left cheek", "right cheek", "mouth", "chin"];
  const countsByRegion = Object.fromEntries(regions.map(region => [region, events.filter(event => event.region === region).length]));
  const topRegion = Object.entries(countsByRegion).sort((a, b) => b[1] - a[1]).find(item => item[1] > 0);
  const sessionDuration = sessionStartedAt ? now - sessionStartedAt : 0;
  const totalRate = sessionDuration > 0 ? (events.length / (sessionDuration / 3600000)).toFixed(1) : "0.0";
  const closest = proximity.closest;
  const facePointCount = face.detected ? face.landmarksCount : 0;
  const handPointCount = hands.count * 21;

  return <main className="content-page activity-page">
    <div className="page-intro"><div><span className="eyebrow">SESSION INSIGHTS</span><h1>Activity</h1><p>Detailed detection metrics and analytics for this camera session.</p></div><span className={"session-chip " + (isActive ? "session-chip-live" : "")}><i />{isActive ? "Session active" : "Session stopped"}</span></div>
    <section className="metric-grid" aria-label="Session summary">
      <article className="metric-card metric-card-primary"><span>Potential touches</span><strong>{events.length}</strong><small>Validated events this session</small></article>
      <article className="metric-card"><span>Session duration</span><strong>{sessionStartedAt ? formatDuration(sessionDuration) : "—"}</strong><small>{sessionStartedAt ? "Since camera started" : "No active session"}</small></article>
      <article className="metric-card"><span>Events per hour</span><strong>{sessionStartedAt ? totalRate : "—"}</strong><small>Current-session average</small></article>
      <article className="metric-card"><span>Most affected region</span><strong className="metric-region">{topRegion ? topRegion[0] : "—"}</strong><small>{topRegion ? topRegion[1] + " potential touches" : "No events recorded"}</small></article>
    </section>
    <section className="activity-grid">
      <article className="panel chart-panel"><div className="panel-heading"><div><span className="eyebrow">EVENT TIMELINE</span><h2>Touch activity</h2></div><span className="panel-unit">EVENTS / 60 MIN</span></div><SessionTimeline events={events} now={now} /></article>
      <article className="panel region-panel"><div className="panel-heading"><div><span className="eyebrow">FACIAL DISTRIBUTION</span><h2>Regions detected</h2></div></div>
        <div className="region-bars">{Object.entries(countsByRegion).map(([region, count]) => <div className="region-row" key={region}><div><span>{region}</span><b>{count}</b></div><div className="region-track"><i style={{ width: events.length ? (count / Math.max(1, ...Object.values(countsByRegion)) * 100) + "%" : "0%" }} /></div></div>)}</div>
        {!events.length && <p className="panel-empty-note">Region statistics will appear after a potential-touch event is validated.</p>}
      </article>
    </section>
    <section className="panel detail-panel">
      <div className="panel-heading"><div><span className="eyebrow">DETECTION ENGINE</span><h2>Live system status</h2></div><span className={"engine-live " + (isActive ? "engine-live-on" : "")}><i />{isActive ? "RUNNING" : "OFFLINE"}</span></div>
      <div className="engine-detail-grid">
        <div className="engine-detail"><span className="detail-icon face-detail">◎</span><div><b>Face Landmarker</b><strong>{face.status === "ready" ? face.detected ? "Face detected" : "Searching for face" : face.status}</strong><small>MediaPipe Face Landmarker · {facePointCount} landmarks visible</small></div></div>
        <div className="engine-detail"><span className="detail-icon hand-detail">⌁</span><div><b>Hand Landmarker</b><strong>{hands.status === "ready" ? hands.count + " " + (hands.count === 1 ? "hand" : "hands") + " tracked" : hands.status}</strong><small>Up to 2 hands · {handPointCount} hand landmarks currently available</small></div></div>
        <div className="engine-detail"><span className="detail-icon calibration-detail">◌</span><div><b>Camera calibration</b><strong>{calibrationProfile ? "Personal profile active" : "Default thresholds"}</strong><small>{calibrationProfile ? "Per-camera threshold profile loaded" : "Using built-in heuristic bands"}</small></div></div>
        <div className="engine-detail"><span className="detail-icon proximity-detail">⌖</span><div><b>Temporal validator</b><strong>{proximity.detection.phase.replace("_", " ")}</strong><small>{proximity.detection.phase === "VALIDATING" ? Math.round(proximity.detection.progress) + "% of confirmation window" : "Sustained proximity required"}</small></div></div>
      </div>
    </section>
    <section className="activity-grid">
      <article className="panel proximity-detail-panel"><div className="panel-heading"><div><span className="eyebrow">HAND RISK PROXIMITY</span><h2>Closest measured approach</h2></div></div>
        {closest ? <div className="closest-measurement"><div className="closest-identity"><strong>{closest.finger} finger</strong><span>Hand {closest.hand} · {closest.region}</span></div><div className="closest-distance">{closest.distance.toFixed(3)} <small>× face width</small></div><div className="measurement-track"><i style={{ width: Math.max(2, Math.min(100, (1 - closest.distance / 0.7) * 100)) + "%" }} /></div><div className="measurement-labels"><span>Far</span><span>Close</span></div></div> : <p className="panel-empty-note">Start the camera and bring a hand into view to see live proximity measurements.</p>}
        <div className="threshold-table"><div><span>Approaching</span><b>{PROXIMITY_THRESHOLDS.approaching.toFixed(2)} × face width</b></div><div><span>Near face</span><b>{PROXIMITY_THRESHOLDS.nearFace.toFixed(2)} × face width</b></div><div><span>Very near / enter</span><b>{closest ? closest.enterDistance.toFixed(2) : PROXIMITY_THRESHOLDS.veryNear.toFixed(2)} × face width</b></div><div><span>Release / hysteresis</span><b>{closest ? closest.releaseDistance.toFixed(2) : PROXIMITY_THRESHOLDS.release.toFixed(2)} × face width</b></div></div>
        <p className="fine-print">Experimental 2D image-space estimates. They cannot confirm physical skin contact or measure true 3D depth.</p>
      </article>
      <article className="panel landmark-panel"><div className="panel-heading"><div><span className="eyebrow">LANDMARK COVERAGE</span><h2>What the camera sees</h2></div></div>
        <div className="landmark-stat"><span>Face mesh</span><strong>{facePointCount}<small> / 478</small></strong><div className="landmark-track"><i style={{ width: (facePointCount / 478 * 100) + "%" }} /></div></div>
        <div className="landmark-stat"><span>Hand points</span><strong>{handPointCount}<small> / 42 max</small></strong><div className="landmark-track"><i style={{ width: (handPointCount / 42 * 100) + "%" }} /></div></div>
        <div className="landmark-stat"><span>Facial regions</span><strong>{proximity.regionCenters ? proximity.regionCenters.length : 0}<small> / 6</small></strong><div className="landmark-track"><i style={{ width: ((proximity.regionCenters ? proximity.regionCenters.length : 0) / 6 * 100) + "%" }} /></div></div>
        <div className="landmark-stat"><span>Fingertip-region pairs</span><strong>{proximity.measurements.length}<small> live</small></strong><div className="landmark-track"><i style={{ width: Math.min(100, proximity.measurements.length / 60 * 100) + "%" }} /></div>
      </article>
    </section>
    <section className="panel events-panel"><div className="panel-heading"><div><span className="eyebrow">SESSION LOG</span><h2>Recent potential touches</h2></div><span className="panel-unit">{events.length} TOTAL</span></div>
      {events.length ? <div className="event-table-wrap"><table className="event-table"><thead><tr><th>Time</th><th>Region</th><th>Finger</th><th>Hand</th><th>Distance</th><th>Duration</th></tr></thead><tbody>{events.slice().reverse().map(event => <tr key={event.id}><td>{formatTime(event.timestamp)}</td><td className="capitalize">{event.region}</td><td className="capitalize">{event.finger}</td><td>{event.hand}</td><td>{event.distance.toFixed(3)} ×</td><td>{Math.round(event.durationMs)} ms</td></tr>)}</tbody></table></div> : <div className="events-empty"><span>◎</span><b>No potential touches recorded</b><p>Validated events will appear here while this camera session is active. Session logs clear when the camera stops.</p></div>}
    </section>
  </main>;
}

function SettingsPage({ settings, setSettings, calibrationProfile, isActive, calibrationOpen, setCalibrationOpen, cameraKey, proximity, onComplete, onResetCalibration, onResetSettings, onStartCamera, cameraError }) {
  const update = (key, value) => setSettings(current => ({ ...current, [key]: value }));
  return <main className="content-page settings-page">
    <div className="page-intro"><div><span className="eyebrow">PREFERENCES</span><h1>Settings</h1><p>Configure detection behaviour and camera overlays.</p></div></div>
    <section className="settings-layout">
      <article className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">DETECTION</span><h2>Detection behaviour</h2></div></div>
        <div className="setting-row setting-range"><div><b>Sensitivity</b><p>Higher sensitivity flags a hand at a greater image-space distance.</p></div><div className="range-control"><strong>{Math.round(settings.sensitivity * 100)}%</strong><input aria-label="Detection sensitivity" type="range" min="0.75" max="1.5" step="0.05" value={settings.sensitivity} onChange={event => update("sensitivity", Number(event.target.value))} /><div className="range-labels"><span>Less sensitive</span><span>More sensitive</span></div></div></div>
        <div className="setting-row"><div><b>Confirmation time</b><p>How long close proximity must remain before logging a potential touch.</p></div><select value={settings.confirmationMs} onChange={event => update("confirmationMs", Number(event.target.value))} aria-label="Confirmation time"><option value="300">300 ms · Fast</option><option value="450">450 ms · Balanced</option><option value="600">600 ms · Careful</option><option value="800">800 ms · Strict</option><option value="1000">1 second · Very strict</option></select></div>
        <div className="setting-row"><div><b>Alert cooldown</b><p>Minimum pause between validated events after a hand leaves the face area.</p></div><select value={settings.cooldownMs} onChange={event => update("cooldownMs", Number(event.target.value))} aria-label="Alert cooldown"><option value="1500">1.5 seconds</option><option value="3000">3 seconds</option><option value="5000">5 seconds</option><option value="8000">8 seconds</option><option value="10000">10 seconds</option></select></div>
      </article>
      <article className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">CAMERA OVERLAYS</span><h2>Visual tracking</h2></div></div>
        <div className="setting-row"><div><b>Face landmarks</b><p>Show the face mesh points and boundary on the camera preview.</p></div><label className="switch"><input type="checkbox" checked={settings.showFaceLandmarks} onChange={event => update("showFaceLandmarks", event.target.checked)} /><span /></label></div>
        <div className="setting-row"><div><b>Hand landmarks</b><p>Show the hand skeleton and detected fingertip positions.</p></div><label className="switch"><input type="checkbox" checked={settings.showHandLandmarks} onChange={event => update("showHandLandmarks", event.target.checked)} /><span /></label></div>
      </article>
      <article className="panel settings-panel calibration-settings"><div className="panel-heading"><div><span className="eyebrow">CAMERA PROFILE</span><h2>Calibration</h2></div><span className={"calibration-badge " + (calibrationProfile ? "calibration-badge-on" : "")}>{calibrationProfile ? "CALIBRATED" : "DEFAULTS"}</span></div>
        <p className="settings-description">{calibrationProfile ? "Personal thresholds saved on this device · " + new Date(calibrationProfile.createdAt).toLocaleDateString() : "No personal profile is saved for this camera. Habitat is using its default proximity thresholds."}</p>
        {!isActive && <div className="inline-note">Start your camera before running calibration.</div>}
        <div className="calibration-actions"><button className="button-primary" type="button" disabled={!isActive} onClick={() => setCalibrationOpen(value => !value)}>{calibrationProfile ? "Recalibrate camera" : "Calibrate camera"}</button><button className="button-secondary" type="button" disabled={!calibrationProfile} onClick={onResetCalibration}>Clear profile</button>{!isActive && <button className="button-secondary" type="button" onClick={onStartCamera}>Start camera</button>}</div>
        {calibrationOpen && isActive && <CalibrationWizard cameraKey={cameraKey} measurements={proximity.measurements} sampleAt={proximity.sampleAt} onComplete={onComplete} onCancel={() => setCalibrationOpen(false)} />}
      </article>
      <article className="panel privacy-panel"><div className="privacy-icon"><ShieldIcon /></div><div><b>Private by design</b><p>Camera inference runs locally in your browser. Video frames are not recorded or uploaded. Calibration profiles and preferences are stored in this browser. Activity events exist only for the current camera session.</p></div></article>
    </section>
    {cameraError && <p className="settings-error" role="alert">{cameraError}</p>}
    <div className="settings-footer"><span>Settings are saved automatically on this device.</span><button className="text-button" type="button" onClick={onResetSettings}>Restore default settings</button></div>
  </main>;
}

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const handCanvasRef = useRef(null);
  const visionDataRef = useRef({ face: null, faceAt: 0, hands: [], handsAt: 0 });
  const [page, setPage] = useState("monitor");
  const [settings, setSettings] = useState(loadAppSettings);
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [cameraKey, setCameraKey] = useState("");
  const [calibrationProfile, setCalibrationProfile] = useState(null);
  const [sessionStartedAt, setSessionStartedAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const faceResultsRef = useRef(null);
  const handResultsRef = useRef(null);
  faceResultsRef.current = (landmarks, at = performance.now()) => { visionDataRef.current.face = landmarks; visionDataRef.current.faceAt = at; };
  handResultsRef.current = (landmarks, at = performance.now()) => { visionDataRef.current.hands = landmarks; visionDataRef.current.handsAt = at; };

  const { status, error: cameraError, start, stop } = useCamera(videoRef);
  const isActive = status === "active";
  const isStarting = status === "starting";
  const face = useFaceLandmarker(videoRef, canvasRef, isActive, faceResultsRef);
  const hands = useHandLandmarker(videoRef, handCanvasRef, isActive, handResultsRef);
  const proximity = useProximityEngine(visionDataRef, isActive, calibrationProfile, settings);

  useEffect(() => { saveAppSettings(settings); }, [settings]);
  useEffect(() => {
    if (!isActive) {
      setCameraKey(""); setCalibrationProfile(null); setCalibrationOpen(false); setSessionStartedAt(null);
      return;
    }
    setSessionStartedAt(Date.now());
    const track = videoRef.current?.srcObject?.getVideoTracks?.()[0];
    if (!track) return;
    const key = createCameraKey(track.getSettings?.() ?? {}, track.label);
    setCameraKey(key);
    setCalibrationProfile(loadCalibrationProfile(key));
  }, [isActive]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const completeCalibration = useCallback(profile => {
    try { saveCalibrationProfile(profile); setCalibrationProfile(profile); setCalibrationOpen(false); }
    catch (error) { console.error("Could not save calibration:", error); }
  }, []);
  const resetCalibration = useCallback(() => {
    if (cameraKey) removeCalibrationProfile(cameraKey);
    setCalibrationProfile(null); setCalibrationOpen(false);
  }, [cameraKey]);
  const resetSettings = useCallback(() => setSettings(resetAppSettings()), []);
  const openPage = nextPage => { setCalibrationOpen(false); setPage(nextPage); };

  const statusView = getMonitorStatus(proximity);
  const eventCount = proximity.detection.eventCount;
  const faceLandmarksCount = visionDataRef.current.face?.length || 0;
  const faceForActivity = { ...face, detected: face.detected, landmarksCount: faceLandmarksCount };

  return <div className="habitat-app">
    <header className="app-topbar">
      <BrandMark />
      <nav className="main-nav" aria-label="Main navigation">
        {NAV_ITEMS.map(item => <button type="button" key={item.id} className={page === item.id ? "nav-button nav-button-active" : "nav-button"} onClick={() => openPage(item.id)} aria-current={page === item.id ? "page" : undefined}><span className="nav-glyph" aria-hidden="true">{item.icon}</span>{item.label}</button>)}
      </nav>
      <div className={"topbar-session " + (isActive ? "topbar-session-active" : "")}><i />{isActive ? "Session active" : "Local session"}</div>
    </header>

    <main className={page === "monitor" ? "monitor-page page-visible" : "monitor-page page-hidden"} aria-hidden={page !== "monitor"}>
      <section className="camera-frame">
        <video ref={videoRef} className={"camera-video " + (isActive ? "camera-video-visible" : "")} autoPlay playsInline muted />
        <canvas ref={canvasRef} className={"camera-overlay-canvas " + (settings.showFaceLandmarks && face.status === "ready" ? "overlay-visible" : "")} aria-hidden="true" />
        <canvas ref={handCanvasRef} className={"camera-overlay-canvas " + (settings.showHandLandmarks && hands.status === "ready" ? "overlay-visible" : "")} aria-hidden="true" />
        <div className="camera-vignette" />
        {!isActive && <div className="camera-start-state"><span className="camera-start-icon"><CameraIcon /></span><h1>{isStarting ? "Starting camera…" : "Your space, in focus."}</h1><p>{cameraError || "Start monitoring to see your live camera and awareness status."}</p><button className="button-primary start-monitoring" type="button" onClick={start} disabled={isStarting}><CameraIcon />{isStarting ? "Connecting" : "Start monitoring"}</button></div>}
        {isActive && <button className="camera-stop" type="button" onClick={stop}>Stop camera</button>}
        <section className={"glass-status glass-status-" + statusView.tone} aria-live="polite">
          <div className="glass-status-main"><span className="glass-status-icon"><ShieldIcon /></span><div><span className="glass-status-label">CURRENT STATUS</span><strong>{isActive ? statusView.label : "Camera off"}</strong><small>{isActive ? statusView.detail : "Start monitoring to begin detection"}</small></div></div>
          <div className="glass-status-count"><span className="glass-hand-icon"><HandIcon /></span><div><small>Potential touches</small><strong>{eventCount}</strong><em>this session</em></div></div>
        </section>
        <div className="camera-private"><ShieldIcon /> Processed on this device</div>
      </section>
    </main>
    {page === "activity" && <ActivityPage proximity={proximity} face={faceForActivity} hands={hands} calibrationProfile={calibrationProfile} sessionStartedAt={sessionStartedAt} now={now} isActive={isActive} />}
    {page === "settings" && <SettingsPage settings={settings} setSettings={setSettings} calibrationProfile={calibrationProfile} isActive={isActive} calibrationOpen={calibrationOpen} setCalibrationOpen={setCalibrationOpen} cameraKey={cameraKey} proximity={proximity} onComplete={completeCalibration} onResetCalibration={resetCalibration} onResetSettings={resetSettings} onStartCamera={start} cameraError={cameraError} />}
  </div>;
}
export default App;

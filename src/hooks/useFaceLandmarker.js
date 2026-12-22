import { useEffect, useState } from "react";
import { createFaceLandmarker } from "../core/vision/faceLandmarker.js";

const FRAME_INTERVAL_MS = 1000 / 15;

function paintLandmarks(canvas, video, landmarks) {
  if (!canvas || !video?.videoWidth || !video?.videoHeight) return;
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, width, height);
  if (!landmarks?.length) return;
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  for (const point of landmarks) { minX = Math.min(minX, point.x); minY = Math.min(minY, point.y); maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y); }
  const padX = (maxX - minX) * 0.08;
  const padY = (maxY - minY) * 0.08;
  context.strokeStyle = "rgba(215, 243, 106, 0.72)";
  context.lineWidth = Math.max(1.4, width / 700);
  context.setLineDash([7, 7]);
  context.strokeRect((minX - padX) * width, (minY - padY) * height, (maxX - minX + padX * 2) * width, (maxY - minY + padY * 2) * height);
  context.setLineDash([]);
  context.fillStyle = "rgba(215, 243, 106, 0.82)";
  const radius = Math.max(1.2, width / 850);
  for (let index = 0; index < landmarks.length; index += 5) {
    const point = landmarks[index];
    context.beginPath(); context.arc(point.x * width, point.y * height, radius, 0, Math.PI * 2); context.fill();
  }
}

export function useFaceLandmarker(videoRef, canvasRef, enabled, resultsRef) {
  const [engine, setEngine] = useState({ status: "idle", detected: false, error: "" });
  useEffect(() => {
    if (!enabled) {
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      if (resultsRef?.current) resultsRef.current(null, performance.now());
      setEngine({ status: "idle", detected: false, error: "" });
      return undefined;
    }
    let cancelled = false;
    let animationFrame = 0;
    let lastInferenceAt = 0;
    let lastVideoTime = -1;
    let landmarker = null;
    setEngine({ status: "loading", detected: false, error: "" });
    async function initialize() {
      try {
        landmarker = await createFaceLandmarker();
        if (cancelled) { landmarker.close(); return; }
        setEngine({ status: "ready", detected: false, error: "" });
        animationFrame = requestAnimationFrame(processFrame);
      } catch (error) {
        if (!cancelled) setEngine({ status: "error", detected: false, error: error?.message || "The face model could not be loaded." });
      }
    }
    function processFrame(now) {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime && now - lastInferenceAt >= FRAME_INTERVAL_MS) {
        lastInferenceAt = now;
        lastVideoTime = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, now);
          const landmarks = result.faceLandmarks?.[0] ?? null;
          paintLandmarks(canvasRef.current, video, landmarks);
          const detected = Boolean(landmarks);
          if (resultsRef?.current) resultsRef.current(landmarks, now);
          setEngine(current => current.detected === detected ? current : { ...current, detected });
        } catch (error) {
          setEngine({ status: "error", detected: false, error: error?.message || "Face detection stopped unexpectedly." });
          landmarker?.close(); landmarker = null; return;
        }
      }
      animationFrame = requestAnimationFrame(processFrame);
    }
    initialize();
    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      landmarker?.close();
      if (resultsRef?.current) resultsRef.current(null);
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [enabled, videoRef, canvasRef, resultsRef]);
  return engine;
}
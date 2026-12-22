import { useEffect, useState } from "react";
import { createHandLandmarker } from "../core/vision/handLandmarker.js";

const FRAME_INTERVAL_MS = 1000 / 12;
const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17],
];

function getPhysicalHandLabel(handedness) {
  const modelLabel = handedness?.[0]?.categoryName;
  // MediaPipe handedness assumes mirrored selfie input. The video fed to the
  // model is unmirrored, so swap the model label for the user's anatomical hand.
  if (modelLabel === "Left") return "RIGHT HAND";
  if (modelLabel === "Right") return "LEFT HAND";
  return "HAND";
}

function paintHands(canvas, video, hands, handedness) {
  if (!canvas || !video?.videoWidth || !video?.videoHeight) return;
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, width, height);
  hands.forEach((landmarks, handIndex) => {
    const stroke = handIndex === 0 ? "rgba(132, 190, 255, 0.94)" : "rgba(215, 243, 106, 0.94)";
    context.strokeStyle = stroke;
    context.lineWidth = Math.max(2, width / 480);
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const [start, end] of CONNECTIONS) {
      const a = landmarks[start];
      const b = landmarks[end];
      if (!a || !b) continue;
      context.beginPath();
      context.moveTo(a.x * width, a.y * height);
      context.lineTo(b.x * width, b.y * height);
      context.stroke();
    }
    context.fillStyle = stroke;
    const radius = Math.max(2.2, width / 420);
    landmarks.forEach((point) => {
      context.beginPath();
      context.arc(point.x * width, point.y * height, radius, 0, Math.PI * 2);
      context.fill();
    });
    const wrist = landmarks[0];
    if (wrist) {
      context.font = `600 ${Math.max(12, width / 65)}px sans-serif`;
      context.fillText(getPhysicalHandLabel(handedness?.[handIndex]), wrist.x * width + 10, wrist.y * height - 12);
    }
  });
}

export function useHandLandmarker(videoRef, canvasRef, enabled, resultsRef) {
  const [engine, setEngine] = useState({ status: "idle", count: 0, error: "" });

  useEffect(() => {
    if (!enabled) {
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      if (resultsRef?.current) resultsRef.current([], performance.now());
      setEngine({ status: "idle", count: 0, error: "" });
      return undefined;
    }

    let cancelled = false;
    let animationFrame = 0;
    let retryTimer = 0;
    let lastInferenceAt = 0;
    let lastVideoTime = -1;
    let landmarker = null;
    let recoveryAttempts = 0;

    setEngine({ status: "loading", count: 0, error: "" });

    function clearPublishedHands() {
      if (resultsRef?.current) resultsRef.current([]);
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    }

    function scheduleRecovery(error, preferCpu = true) {
      if (cancelled) return;
      landmarker?.close();
      landmarker = null;
      clearPublishedHands();
      recoveryAttempts += 1;
      const delay = Math.min(8000, 500 * (2 ** Math.min(recoveryAttempts - 1, 4)));
      setEngine({
        status: "recovering",
        count: 0,
        error: error?.message || "Hand tracking briefly interrupted. Recovering…",
      });
      retryTimer = window.setTimeout(() => {
        if (!cancelled) initialize(preferCpu ? "CPU" : "GPU");
      }, delay);
    }

    async function initialize(delegate = "GPU") {
      try {
        landmarker = await createHandLandmarker({ delegate });
        if (cancelled) {
          landmarker.close();
          landmarker = null;
          return;
        }
        recoveryAttempts = 0;
        lastVideoTime = -1;
        lastInferenceAt = 0;
        setEngine({ status: "ready", count: 0, error: "" });
        if (!animationFrame) animationFrame = requestAnimationFrame(processFrame);
      } catch (error) {
        if (!cancelled) {
          if (delegate === "GPU") {
            scheduleRecovery(error, true);
          } else {
            recoveryAttempts += 1;
            const delay = Math.min(8000, 500 * (2 ** Math.min(recoveryAttempts - 1, 4)));
            setEngine({ status: "recovering", count: 0, error: error?.message || "Hand model unavailable. Retrying…" });
            retryTimer = window.setTimeout(() => {
              if (!cancelled) initialize("CPU");
            }, delay);
          }
        }
      }
    }

    function processFrame(now) {
      animationFrame = 0;
      if (cancelled) return;
      const video = videoRef.current;
      if (landmarker && video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          video.currentTime !== lastVideoTime && now - lastInferenceAt >= FRAME_INTERVAL_MS) {
        lastInferenceAt = now;
        lastVideoTime = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, now);
          const hands = result.landmarks ?? [];
          if (resultsRef?.current) resultsRef.current(hands, now);
          paintHands(canvasRef.current, video, hands, result.handedness);
          setEngine(current => current.count === hands.length ? current : { ...current, count: hands.length });
        } catch (error) {
          scheduleRecovery(error, true);
        }
      }
      if (!cancelled) animationFrame = requestAnimationFrame(processFrame);
    }

    initialize("GPU");
    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      window.clearTimeout(retryTimer);
      landmarker?.close();
      if (resultsRef?.current) resultsRef.current([]);
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [enabled, videoRef, canvasRef, resultsRef]);

  return engine;
}

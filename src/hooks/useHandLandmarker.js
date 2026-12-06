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

function paintHands(canvas, video, hands) {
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
      context.fillText(`HAND ${handIndex + 1}`, wrist.x * width + 10, wrist.y * height - 12);
    }
  });
}

export function useHandLandmarker(videoRef, canvasRef, enabled, resultsRef) {
  const [engine, setEngine] = useState({ status: "idle", count: 0, error: "" });

  useEffect(() => {
    if (!enabled) {
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      if (resultsRef?.current) resultsRef.current([]);
      setEngine({ status: "idle", count: 0, error: "" });
      return undefined;
    }

    let cancelled = false;
    let animationFrame = 0;
    let lastInferenceAt = 0;
    let lastVideoTime = -1;
    let landmarker = null;
    setEngine({ status: "loading", count: 0, error: "" });

    async function initialize() {
      try {
        landmarker = await createHandLandmarker();
        if (cancelled) {
          landmarker.close();
          return;
        }
        setEngine({ status: "ready", count: 0, error: "" });
        animationFrame = requestAnimationFrame(processFrame);
      } catch (error) {
        if (!cancelled) {
          setEngine({ status: "error", count: 0, error: error?.message || "The hand model could not be loaded." });
        }
      }
    }

    function processFrame(now) {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          video.currentTime !== lastVideoTime && now - lastInferenceAt >= FRAME_INTERVAL_MS) {
        lastInferenceAt = now;
        lastVideoTime = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, now);
          const hands = result.landmarks ?? [];
          if (resultsRef?.current) resultsRef.current(hands);
          paintHands(canvasRef.current, video, hands);
          setEngine(current => current.count === hands.length ? current : { ...current, count: hands.length });
        } catch (error) {
          setEngine({ status: "error", count: 0, error: error?.message || "Hand detection stopped unexpectedly." });
          landmarker?.close();
          landmarker = null;
          return;
        }
      }
      animationFrame = requestAnimationFrame(processFrame);
    }

    initialize();
    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      landmarker?.close();
      if (resultsRef?.current) resultsRef.current([]);
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [enabled, videoRef, canvasRef, resultsRef]);

  return engine;
}

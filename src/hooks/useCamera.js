import { useCallback, useEffect, useRef, useState } from "react";
import { openCamera, releaseCamera } from "../core/camera/cameraController.js";

function getCameraError(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera permission was denied. Allow camera access in your browser's site settings, then try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera was found. Connect a camera and try again.";
    case "NotReadableError":
    case "TrackStartError":
      return "Your camera may already be in use by another app. Close other camera apps and try again.";
    case "OverconstrainedError":
      return "The selected camera cannot satisfy the requested video settings. Try another camera.";
    case "SecurityError":
      return "Camera access is blocked in this context. Open Habitat on localhost or through HTTPS.";
    default:
      return error?.message || "The camera could not be started. Check your device and browser permissions.";
  }
}

export function useCamera(videoRef) {
  const streamRef = useRef(null);
  const startingRef = useRef(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    releaseCamera(stream, videoRef.current);
    setStatus("idle");
  }, [videoRef]);

  const start = useCallback(async () => {
    if (startingRef.current || streamRef.current) return;
    startingRef.current = true;
    setError("");
    setStatus("starting");

    try {
      const stream = await openCamera(videoRef.current);
      streamRef.current = stream;
      const [videoTrack] = stream.getVideoTracks();
      videoTrack?.addEventListener("ended", () => {
        if (streamRef.current === stream) {
          streamRef.current = null;
          releaseCamera(stream, videoRef.current);
          setStatus("idle");
          setError("The camera connection ended. Check the device and start a new session.");
        }
      }, { once: true });
      setStatus("active");
    } catch (cameraError) {
      setError(getCameraError(cameraError));
      setStatus("idle");
    } finally {
      startingRef.current = false;
    }
  }, [videoRef]);

  useEffect(() => () => {
    releaseCamera(streamRef.current, videoRef.current);
    streamRef.current = null;
  }, [videoRef]);

  return { status, error, start, stop };
}

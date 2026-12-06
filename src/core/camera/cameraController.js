export async function openCamera(videoElement) {
  if (!videoElement) {
    throw new Error("Camera preview is not ready. Refresh the page and try again.");
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser does not support camera access. Use a recent browser on localhost or HTTPS.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 },
    },
  });

  try {
    videoElement.srcObject = stream;
    await videoElement.play();
    return stream;
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    videoElement.srcObject = null;
    throw error;
  }
}

export function releaseCamera(stream, videoElement) {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }

  if (videoElement && (!stream || videoElement.srcObject === stream)) {
    videoElement.pause();
    videoElement.srcObject = null;
  }
}

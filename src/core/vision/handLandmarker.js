import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/models/hand_landmarker.task";

async function createWithDelegate(vision, delegate) {
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export async function createHandLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  try {
    return await createWithDelegate(vision, "GPU");
  } catch (gpuError) {
    try {
      return await createWithDelegate(vision, "CPU");
    } catch (cpuError) {
      throw new Error("Unable to initialize the hand model on GPU or CPU: " + (cpuError?.message || gpuError?.message || "Unknown error"));
    }
  }
}

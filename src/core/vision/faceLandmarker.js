import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/models/face_landmarker.task";

async function createWithDelegate(vision, delegate) {
  return FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: "VIDEO",
    numFaces: 1,
    minFaceDetectionConfidence: 0.55,
    minFacePresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  });
}

export async function createFaceLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  try {
    return await createWithDelegate(vision, "GPU");
  } catch (gpuError) {
    try {
      return await createWithDelegate(vision, "CPU");
    } catch (cpuError) {
      throw new Error("Unable to initialize the face model on GPU or CPU: " + (cpuError?.message || gpuError?.message || "Unknown error"));
    }
  }
}
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(projectRoot, "node_modules/@mediapipe/tasks-vision/wasm");
const destination = resolve(projectRoot, "public/mediapipe/wasm");
const modelDirectory = resolve(projectRoot, "public/models");
const models = [
  {
    file: "face_landmarker.task",
    url: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    label: "Face Landmarker",
  },
  {
    file: "hand_landmarker.task",
    url: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    label: "Hand Landmarker",
  },
];

if (!existsSync(source)) {
  console.error("MediaPipe WASM assets were not found. Run npm install first.");
  process.exit(1);
}
mkdirSync(dirname(destination), { recursive: true });
rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });

const requiredFiles = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_nosimd_internal.js",
  "vision_wasm_nosimd_internal.wasm",
];
for (const file of requiredFiles) {
  if (!existsSync(resolve(destination, file))) {
    console.error("Expected MediaPipe runtime file is missing: " + file);
    process.exit(1);
  }
}

mkdirSync(modelDirectory, { recursive: true });
for (const model of models) {
  const modelPath = resolve(modelDirectory, model.file);
  if (existsSync(modelPath)) continue;
  console.log(`Downloading the ${model.label} model...`);
  const response = await fetch(model.url);
  if (!response.ok) throw new Error(`${model.label} download failed: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength < 1000000) {
    throw new Error(`Downloaded ${model.label} model is unexpectedly small; refusing to save it.`);
  }
  writeFileSync(modelPath, bytes);
}
console.log("MediaPipe WASM runtime and vision models are ready.");

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(projectRoot, "node_modules/@mediapipe/tasks-vision/wasm");
const destination = resolve(projectRoot, "public/mediapipe/wasm");
const modelDirectory = resolve(projectRoot, "public/models");
const faceModel = resolve(modelDirectory, "face_landmarker.task");
const faceModelUrl = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

if (!existsSync(source)) { console.error("MediaPipe WASM assets were not found. Run npm install first."); process.exit(1); }
mkdirSync(dirname(destination), { recursive: true });
rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });

const requiredFiles = ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_nosimd_internal.js", "vision_wasm_nosimd_internal.wasm"];
for (const file of requiredFiles) { if (!existsSync(resolve(destination, file))) { console.error("Expected MediaPipe runtime file is missing: " + file); process.exit(1); } }

mkdirSync(modelDirectory, { recursive: true });
if (!existsSync(faceModel)) {
  console.log("Downloading the MediaPipe Face Landmarker model...");
  const response = await fetch(faceModelUrl);
  if (!response.ok) throw new Error("Face model download failed: HTTP " + response.status);
  const model = Buffer.from(await response.arrayBuffer());
  if (model.byteLength < 1000000) throw new Error("Downloaded face model is unexpectedly small; refusing to save it.");
  writeFileSync(faceModel, model);
}
console.log("MediaPipe WASM runtime and Face Landmarker model are ready.");
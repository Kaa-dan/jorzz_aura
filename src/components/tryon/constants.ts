// Where MediaPipe loads its runtime and models from. Kept in one place so a
// self-hosted mirror only needs a change here.
const VERSION = "1.3.0";
const MODELS = "https://storage.googleapis.com/mediapipe-models";

export const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;

export const MODEL_URLS = {
  face: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  pose: `${MODELS}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
  hand: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
} as const;

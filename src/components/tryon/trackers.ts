// MediaPipe wrapper: loads only the landmarkers a product needs, prefers the
// GPU delegate and falls back to CPU (creation failure, or a GPU error on the
// first detections), and switches between VIDEO and IMAGE running modes.
import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type { TryOnKind } from "@/lib/tryon";
import { MEDIAPIPE_WASM, MODEL_URLS } from "./constants";

export type Landmarks = NormalizedLandmark[];
export type Detection = { face?: Landmarks; pose?: Landmarks; hand?: Landmarks };
export type Delegate = "GPU" | "CPU";
type Mode = "VIDEO" | "IMAGE";
type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
type Source = HTMLVideoElement | HTMLImageElement;

const needs: Record<TryOnKind, { face: boolean; pose: boolean; hand: boolean }> = {
  earrings: { face: true, pose: false, hand: false },
  necklace: { face: true, pose: true, hand: false },
  ring: { face: false, pose: false, hand: true },
};

async function build(fileset: Fileset, kind: TryOnKind, delegate: Delegate, runningMode: Mode) {
  const want = needs[kind];
  const base = (url: string) => ({ modelAssetPath: url, delegate });
  const [face, pose, hand] = await Promise.all([
    want.face
      ? FaceLandmarker.createFromOptions(fileset, { baseOptions: base(MODEL_URLS.face), runningMode, numFaces: 1 })
      : null,
    want.pose
      ? PoseLandmarker.createFromOptions(fileset, { baseOptions: base(MODEL_URLS.pose), runningMode, numPoses: 1 })
      : null,
    want.hand
      ? HandLandmarker.createFromOptions(fileset, { baseOptions: base(MODEL_URLS.hand), runningMode, numHands: 1 })
      : null,
  ]);
  return { face, pose, hand };
}

export class Trackers {
  private _mode: Mode = "VIDEO";
  private lastTs = 0;
  private switching: Promise<void> | null = null;
  private closed = false;
  private failures = 0;

  private constructor(
    private fileset: Fileset,
    private kind: TryOnKind,
    private tasks: Awaited<ReturnType<typeof build>>,
    public delegate: Delegate,
  ) {}

  static async create(kind: TryOnKind) {
    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
    try {
      return new Trackers(fileset, kind, await build(fileset, kind, "GPU", "VIDEO"), "GPU");
    } catch (err) {
      console.info("[try-on] GPU delegate unavailable, using CPU", err);
      return new Trackers(fileset, kind, await build(fileset, kind, "CPU", "VIDEO"), "CPU");
    }
  }

  get mode() {
    return this._mode;
  }

  /** True while a mode switch or CPU rebuild is in flight. */
  get busy() {
    return this.switching !== null;
  }

  async setMode(mode: Mode) {
    if (this.switching) await this.switching;
    if (mode === this._mode) return;
    this.switching = (async () => {
      const { face, pose, hand } = this.tasks;
      await Promise.all([face?.setOptions({ runningMode: mode }), pose?.setOptions({ runningMode: mode }), hand?.setOptions({ runningMode: mode })]);
      this._mode = mode;
    })();
    try {
      await this.switching;
    } finally {
      this.switching = null;
    }
  }

  /**
   * Detect on a video frame (VIDEO mode) or a still image (IMAGE mode).
   * Returns null when detection could not run (try again later).
   */
  detect(source: Source): Detection | null {
    if (this.switching) return null;
    try {
      const out = this.run(source);
      this.failures = 0;
      return out;
    } catch (err) {
      // Some GPUs create the graph fine and then fail on the first frame.
      if (this.delegate === "GPU") void this.fallBackToCpu(err);
      else if (++this.failures === 1) console.warn("[try-on] detection failed", err);
      return null;
    }
  }

  /** Detection keeps failing even on CPU (e.g. no WebGL at all for image input). */
  get broken() {
    return this.delegate === "CPU" && this.failures >= 5;
  }

  private run(source: Source): Detection {
    const { face, pose, hand } = this.tasks;
    const out: Detection = {};
    if (this._mode === "VIDEO") {
      const ts = Math.max(this.lastTs + 1, performance.now());
      this.lastTs = ts;
      if (face) out.face = face.detectForVideo(source, ts).faceLandmarks[0];
      if (pose) out.pose = pose.detectForVideo(source, ts).landmarks[0];
      if (hand) out.hand = hand.detectForVideo(source, ts).landmarks[0];
    } else {
      if (face) out.face = face.detect(source).faceLandmarks[0];
      if (pose) out.pose = pose.detect(source).landmarks[0];
      if (hand) out.hand = hand.detect(source).landmarks[0];
    }
    return out;
  }

  private async fallBackToCpu(err: unknown) {
    console.info("[try-on] GPU detection failed, switching to CPU", err);
    const rebuild = (async () => {
      const next = await build(this.fileset, this.kind, "CPU", this._mode);
      if (this.closed) {
        for (const t of [next.face, next.pose, next.hand]) t?.close();
        return;
      }
      this.closeTasks();
      this.tasks = next;
      this.delegate = "CPU";
    })();
    this.switching = rebuild;
    try {
      await rebuild;
    } finally {
      this.switching = null;
    }
  }

  private closeTasks() {
    const { face, pose, hand } = this.tasks;
    for (const t of [face, pose, hand]) {
      try {
        t?.close();
      } catch {
        /* already closed */
      }
    }
  }

  close() {
    this.closed = true;
    this.closeTasks();
  }
}

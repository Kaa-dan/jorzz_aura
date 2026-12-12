// Turns landmarks into where (and how big) to draw the jewellery PNG.
// Everything here works in source-image pixels of the raw (unmirrored)
// camera frame or photo; mirroring is applied later to the whole canvas, so
// left/right stays consistent between landmarks, video and overlays.
import type { EarringAsset, NecklaceAsset, RingAsset, TryOnAsset } from "@/lib/tryon";
import type { Smooth } from "./one-euro";
import type { Detection, Landmarks } from "./trackers";

/** One PNG placement: the anchor (ax, ay) in PNG pixels lands on (x, y). */
export type DrawOp = {
  x: number;
  y: number;
  angle: number;
  scale: number;
  flipX: boolean;
  ax: number;
  ay: number;
  alpha: number;
  /**
   * Necklace lengths: PNG rows between `ay` and `cutY` (the sides of the "U")
   * are stretched by `extra` PNG pixels so the pendant below hangs lower
   * without being distorted itself.
   */
  stretch?: { cutY: number; extra: number };
};

export type Finger = "index" | "middle" | "ring";
export type PlaceOptions = { finger: Finger; extraDropMm: number };

type V = { x: number; y: number; z: number };

const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const lerp = (a: V, b: V, t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
const len2 = (a: V) => Math.hypot(a.x, a.y);
const len3 = (a: V) => Math.hypot(a.x, a.y, a.z);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smoothstep = (lo: number, hi: number, t: number) => {
  const k = clamp01((t - lo) / (hi - lo));
  return k * k * (3 - 2 * k);
};

/**
 * Landmark → pixels. MediaPipe's normalised z uses roughly the same scale as
 * x, so multiplying by the width gives usable 3D distances that do not
 * shrink when the head or hand turns.
 */
function px(l: Landmarks, i: number, w: number, h: number): V {
  return { x: l[i].x * w, y: l[i].y * h, z: l[i].z * w };
}

/** Smooth a point under a name; returns the filtered x/y (z passes through). */
function sp(s: Smooth, key: string, p: V): V {
  return { x: s.value(`${key}.x`, p.x), y: s.value(`${key}.y`, p.y), z: p.z };
}

// ---------------------------------------------------------------- Earrings

/*
 * Face Mesh has no ear landmarks, so the lobe is inferred from the face
 * silhouette next to it. On each side the contour runs
 *   234 / 454  at the tragus (cheek edge, about eye-to-nose level),
 *    93 / 323  just below, around the nose tip,
 *   132 / 361  around the mouth corners, at the upper jaw.
 * The piercing point of an earlobe sits roughly at nose-base level, just
 * behind and outside that contour, so we take a point 40% of the way from
 * 93 to 132 (361 to 323 on the other side) and push it outward by ~3% of the
 * face width. 234 ↔ 454 is also the widest span of the face (bizygomatic
 * breadth, ~140 mm in adults), which gives the mm → px scale.
 */
const FACE_WIDTH_MM = 140;
const EAR = {
  right: { upper: 93, lower: 132, out: -1 }, // the wearer's right ear (image left before mirroring)
  left: { upper: 323, lower: 361, out: 1 },
} as const;

function placeEarrings(face: Landmarks, w: number, h: number, a: EarringAsset, s: Smooth): DrawOp[] {
  const R = px(face, 234, w, h);
  const L = px(face, 454, w, h);
  const nose = px(face, 1, w, h);
  const faceW = s.value("faceW", len3(sub(L, R)));
  // Face "horizontal" axis, smoothed component-wise to avoid angle wrap.
  const ux0 = (L.x - R.x) / len2(sub(L, R));
  const uy0 = (L.y - R.y) / len2(sub(L, R));
  const ux = s.value("ux", ux0);
  const uy = s.value("uy", uy0);
  const roll = Math.atan2(uy, ux);

  // Yaw: where the nose tip sits between the two cheek edges (0.5 = facing
  // the camera). As the head turns, the nose slides toward the far side, and
  // the ear on that side disappears behind the head.
  const span = (L.x - R.x) * ux0 + (L.y - R.y) * uy0;
  const r = s.value("yaw", ((nose.x - R.x) * ux0 + (nose.y - R.y) * uy0) / span);

  const scale = (a.widthMm * (faceW / FACE_WIDTH_MM)) / a.width;
  const ops: DrawOp[] = [];
  for (const side of ["right", "left"] as const) {
    const e = EAR[side];
    const base = lerp(px(face, e.upper, w, h), px(face, e.lower, w, h), 0.4);
    const lobe = sp(s, side, { x: base.x + ux * e.out * 0.03 * faceW, y: base.y + uy * e.out * 0.03 * faceW, z: base.z });
    const facing = side === "right" ? r : 1 - r;
    const alpha = smoothstep(0.2, 0.34, facing);
    if (alpha < 0.02) continue;
    ops.push({ x: lobe.x, y: lobe.y, angle: roll, scale, flipX: side === "left", ax: a.attach[0], ay: a.attach[1], alpha });
  }
  return ops;
}

// ---------------------------------------------------------------- Necklace

/*
 * The chain ends sit at the sides of the neck base. With a face we use the
 * chin (152) and the cheek edges (234/454): an adult neck is ~100–110 mm
 * wide; we use ≈ 0.62 × the 140 mm face width, slightly narrow so the chain
 * ends land on the skin rather than the collar. The neck base is placed 45%
 * of the way from the chin to the shoulder line from PoseLandmarker (11 = left, 12 = right
 * shoulder); when the shoulders are out of frame (close selfies), it is
 * estimated straight down from the chin instead. Without a face, the
 * shoulders alone give the scale (neck ≈ 0.24 × shoulder-joint span).
 */
const NECK_WIDTH_MM = 100;

function placeNecklace(det: Detection, w: number, h: number, a: NecklaceAsset, s: Smooth, extraDropMm: number): DrawOp | null {
  const { face, pose } = det;
  const shouldersOk =
    !!pose && (pose[11].visibility ?? 1) > 0.5 && (pose[12].visibility ?? 1) > 0.5;
  if (!face && !shouldersOk) return null;

  let center: V;
  let neckW: number;
  let angle: number;
  if (face) {
    const R = px(face, 234, w, h);
    const L = px(face, 454, w, h);
    const chin = px(face, 152, w, h);
    const faceW = len3(sub(L, R));
    neckW = 0.62 * faceW;
    const u = sub(L, R);
    const n = len2(u);
    const down = { x: -u.y / n, y: u.x / n, z: 0 };
    if (shouldersOk) {
      const S = lerp(px(pose!, 12, w, h), px(pose!, 11, w, h), 0.5);
      center = lerp(chin, S, 0.45);
      const sh = sub(px(pose!, 11, w, h), px(pose!, 12, w, h));
      angle = Math.atan2(sh.y, sh.x);
    } else {
      center = { x: chin.x + down.x * 0.36 * faceW, y: chin.y + down.y * 0.36 * faceW, z: chin.z };
      angle = Math.atan2(u.y, u.x) * 0.3; // a necklace hangs; follow head roll only a little
    }
  } else {
    const r = px(pose!, 12, w, h);
    const l = px(pose!, 11, w, h);
    const sh = sub(l, r);
    const shoulderW = len2(sh);
    neckW = 0.24 * shoulderW;
    angle = Math.atan2(sh.y, sh.x);
    const S = lerp(r, l, 0.5);
    center = { x: S.x + (sh.y / shoulderW) * 0.12 * shoulderW, y: S.y - (sh.x / shoulderW) * 0.12 * shoulderW, z: S.z };
  }

  const c = sp(s, "neck", center);
  neckW = s.value("neckW", neckW);
  const ca = s.value("na.c", Math.cos(angle));
  const sa = s.value("na.s", Math.sin(angle));
  angle = Math.atan2(sa, ca);

  const dx = a.right[0] - a.left[0];
  const dy = a.right[1] - a.left[1];
  const scale = neckW / Math.hypot(dx, dy);
  const ax = (a.left[0] + a.right[0]) / 2;
  const ay = (a.left[1] + a.right[1]) / 2;
  const op: DrawOp = { x: c.x, y: c.y, angle: angle - Math.atan2(dy, dx), scale, flipX: false, ax, ay, alpha: 1 };
  if (extraDropMm > 0) {
    const extraPx = extraDropMm * (neckW / NECK_WIDTH_MM); // on screen
    op.stretch = { cutY: ay + 0.6 * (a.height - ay), extra: extraPx / scale };
  }
  return op;
}

// -------------------------------------------------------------------- Ring

/*
 * HandLandmarker: MCP knuckles are 5 (index), 9 (middle), 13 (ring),
 * 17 (pinky); the PIP joints are 6, 10, 14. A ring sits on the proximal
 * phalanx, ~38% of the way from MCP to PIP. Fingers sit side by side at the
 * base, so the finger width ≈ the spacing of neighbouring MCP landmarks;
 * at the base phalanx the finger fills that spacing almost exactly (×1.0),
 * which keeps the band from looking narrower than the finger.
 */
const FINGERS: Record<Finger, { mcp: number; pip: number; neighbours: [number, number][] }> = {
  index: { mcp: 5, pip: 6, neighbours: [[5, 9]] },
  middle: { mcp: 9, pip: 10, neighbours: [[5, 9], [9, 13]] },
  ring: { mcp: 13, pip: 14, neighbours: [[9, 13], [13, 17]] },
};

function placeRing(hand: Landmarks, w: number, h: number, a: RingAsset, s: Smooth, finger: Finger): DrawOp {
  const f = FINGERS[finger];
  const mcp = px(hand, f.mcp, w, h);
  const pip = px(hand, f.pip, w, h);
  const spacing = f.neighbours.reduce((sum, [i, j]) => sum + len3(sub(px(hand, i, w, h), px(hand, j, w, h))), 0) / f.neighbours.length;
  const width = s.value("fw", spacing * 1.0);
  const p = sp(s, "ring", lerp(mcp, pip, 0.38));
  const d = sub(pip, mcp);
  const n = len2(d) || 1;
  const dirX = s.value("rd.x", d.x / n);
  const dirY = s.value("rd.y", d.y / n);
  // The PNG's finger runs top → bottom; turn its "up" toward the fingertip.
  const dx = a.right[0] - a.left[0];
  const dy = a.right[1] - a.left[1];
  const angle = Math.atan2(dirY, dirX) + Math.PI / 2 - Math.atan2(dy, dx);
  return {
    x: p.x,
    y: p.y,
    angle,
    scale: width / Math.hypot(dx, dy),
    flipX: false,
    ax: (a.left[0] + a.right[0]) / 2,
    ay: (a.left[1] + a.right[1]) / 2,
    alpha: 1,
  };
}

/** Placement for the current product, or null when nothing is tracked. */
export function place(asset: TryOnAsset, det: Detection, w: number, h: number, s: Smooth, opts: PlaceOptions): DrawOp[] | null {
  switch (asset.kind) {
    case "earrings":
      return det.face ? placeEarrings(det.face, w, h, asset, s) : null;
    case "necklace": {
      const op = placeNecklace(det, w, h, asset, s, opts.extraDropMm);
      return op ? [op] : null;
    }
    case "ring":
      return det.hand ? [placeRing(det.hand, w, h, asset, s, opts.finger)] : null;
  }
}

/** Extra drop for longer necklace lengths, e.g. 16" → 18" ≈ 25 mm lower. */
export function extraDropFor(option: { name: string; values: string[] } | undefined, value: string | undefined) {
  if (!option || !/length/i.test(option.name) || !value) return 0;
  const inches = (v: string) => parseFloat(v);
  const base = inches(option.values[0]);
  const chosen = inches(value);
  if (!Number.isFinite(base) || !Number.isFinite(chosen)) return 0;
  // Two more inches of chain lowers the front of the "U" by about one inch.
  return Math.max(0, ((chosen - base) / 2) * 25.4);
}

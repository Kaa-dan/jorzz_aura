import type { DrawOp } from "./placement";

export type Fit = "cover" | "contain";

/** Size the canvas backing store to its CSS box (capped at 2× DPR). */
export function syncCanvasSize(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (w && h && (canvas.width !== w || canvas.height !== h)) {
    canvas.width = w;
    canvas.height = h;
  }
}

function drawOp(ctx: CanvasRenderingContext2D, img: HTMLImageElement, op: DrawOp) {
  ctx.save();
  ctx.globalAlpha = op.alpha;
  ctx.translate(op.x, op.y);
  ctx.rotate(op.angle);
  ctx.scale(op.flipX ? -op.scale : op.scale, op.scale);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!op.stretch) {
    ctx.drawImage(img, -op.ax, -op.ay);
  } else {
    // Three bands: above the anchors as-is, the chain sides stretched,
    // the pendant below as-is (shifted down by the stretch).
    const { cutY, extra } = op.stretch;
    const top = Math.round(op.ay);
    const cut = Math.round(cutY);
    const ov = 0.5; // tiny overlap hides seams between bands
    ctx.drawImage(img, 0, 0, W, top, -op.ax, -op.ay, W, top + ov);
    ctx.drawImage(img, 0, top, W, cut - top, -op.ax, top - op.ay, W, cut - top + extra + ov);
    ctx.drawImage(img, 0, cut, W, H - cut, -op.ax, cut - op.ay + extra, W, H - cut);
  }
  ctx.restore();
}

/**
 * Draw the source (video frame or photo) fitted into the canvas, then the
 * jewellery on top. Ops are in source pixels; one transform maps both, and
 * mirroring flips the whole scene so overlays stay glued to the landmarks.
 */
export function drawScene(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sw: number,
  sh: number,
  fit: Fit,
  mirror: boolean,
  jewel: HTMLImageElement | null,
  ops: DrawOp[] | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#2a2320";
  ctx.fillRect(0, 0, cw, ch);
  const s = fit === "cover" ? Math.max(cw / sw, ch / sh) : Math.min(cw / sw, ch / sh);
  const ox = (cw - sw * s) / 2;
  const oy = (ch - sh * s) / 2;
  ctx.setTransform(mirror ? -s : s, 0, 0, s, mirror ? cw - ox : ox, oy);
  ctx.drawImage(source, 0, 0, sw, sh);
  if (!jewel || !ops) return;
  // A soft contact shadow helps the piece sit on skin instead of floating.
  ctx.shadowColor = "rgba(30, 20, 10, 0.35)";
  ctx.shadowBlur = Math.max(2, 3 * s);
  ctx.shadowOffsetY = Math.max(1, 1.5 * s);
  for (const op of ops) drawOp(ctx, jewel, op);
  ctx.shadowColor = "transparent";
}

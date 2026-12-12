// One Euro filter (Casiez et al. 2012): heavy smoothing when a value is
// still, light smoothing when it moves fast, so overlays neither jitter
// nor lag behind quick head or hand movements.

function alpha(cutoff: number, dt: number) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

class OneEuro {
  private x: number | null = null;
  private dx = 0;
  private t = 0;

  constructor(
    private minCutoff: number,
    private beta: number,
    private dCutoff = 1,
  ) {}

  filter(value: number, tSec: number) {
    if (this.x === null) {
      this.x = value;
      this.t = tSec;
      return value;
    }
    const dt = Math.max(1e-3, tSec - this.t);
    this.t = tSec;
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }
}

/** A bag of named One Euro filters; values are in source-image pixels. */
export class Smoother {
  private filters = new Map<string, OneEuro>();
  private t = 0;

  constructor(
    private minCutoff = 1.2,
    private beta = 0.012,
  ) {}

  /** Set the timestamp (ms) used by the following `value` calls. */
  at(ms: number) {
    this.t = ms / 1000;
    return this;
  }

  value(key: string, v: number) {
    let f = this.filters.get(key);
    if (!f) this.filters.set(key, (f = new OneEuro(this.minCutoff, this.beta)));
    return f.filter(v, this.t);
  }

  reset() {
    this.filters.clear();
  }
}

/** Pass-through used for still photos. */
export const noSmoothing = { value: (_key: string, v: number) => v };
export type Smooth = { value: (key: string, v: number) => number };

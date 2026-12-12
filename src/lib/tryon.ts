// Live try-on: shared types. Assets are transparent PNG cutouts in
// /public/tryon, described in ./tryon-assets.ts (generated, one entry per
// product slug). All anchor coordinates are in the PNG's own pixels.

export type TryOnKind = "earrings" | "necklace" | "ring";

export type Point = [x: number, y: number];

type Base = {
  slug: string;
  /** Public path of the transparent PNG, e.g. "/tryon/pearl-studs.png" */
  src: string;
  /** Pixel size of the PNG */
  width: number;
  height: number;
};

/** One earring (worn on both ears; mirrored for the left ear). */
export type EarringAsset = Base & {
  kind: "earrings";
  /** Where the earring meets the earlobe (top of the piece) */
  attach: Point;
  /** Real width of the earring in millimetres, for scaling against the face */
  widthMm: number;
};

/** A necklace seen from the front, hanging in a "U". */
export type NecklaceAsset = Base & {
  kind: "necklace";
  /** The two chain ends that sit at the sides of the neck */
  left: Point;
  right: Point;
};

/**
 * The front half of a ring, seen with the finger running top to bottom.
 * The back half is not drawn, so the band appears to wrap the finger.
 */
export type RingAsset = Base & {
  kind: "ring";
  /** Outer edges of the band where it meets the finger's sides */
  left: Point;
  right: Point;
};

export type TryOnAsset = EarringAsset | NecklaceAsset | RingAsset;

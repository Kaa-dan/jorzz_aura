// Studio renders shipped in /public/renders (<slug>-1.webp is the front view,
// <slug>-2.webp the angled detail). They stand in until real photography is
// ready: upload photos in the admin and they replace the renders.
const rendered = new Set([
  "luna-pendant-necklace",
  "pearl-drop-necklace",
  "aura-layered-chain",
  "everyday-huggie-hoops",
  "zircon-drop-earrings",
  "pearl-studs",
  "signet-stack-ring",
  "emerald-halo-ring",
  "twist-band-ring",
  "tennis-bracelet",
  "ruby-charm-bracelet",
  "beach-anklet",
]);

/** Image sources for a product, first is the main view. Empty when none exist. */
export function productImages(p: { slug: string; image?: string; images?: string[] }): string[] {
  if (p.images?.length) return p.images;
  const renders = rendered.has(p.slug) ? [`/renders/${p.slug}-1.webp`, `/renders/${p.slug}-2.webp`] : [];
  if (p.image) return [p.image, ...renders.slice(1)];
  return renders;
}

// Product types, categories and the seed catalogue.
// Live product data comes from MongoDB (see src/lib/server/catalog.ts);
// `seedProducts` is only used by `npm run db:seed`.

/** Categories are managed in the admin and live in MongoDB (see src/lib/server/categories.ts). */
export type CategorySlug = string;

/** What menus and filters need. */
export type CategoryLink = { slug: CategorySlug; name: string };

export type Category = {
  slug: CategorySlug;
  name: string;
  blurb: string;
  /** Cover image; falls back to a product photo. */
  image?: string;
};

/** Stock held for one value of a product's option, e.g. ring size 7. */
export type Variant = { value: string; stock: number };

/** What the storefront sees. Never add cost or supplier data here: it is sent to browsers. */
export type Product = {
  id: string;
  slug: string;
  name: string;
  category: CategorySlug;
  price: number;
  compareAtPrice?: number;
  short: string;
  description: string;
  details: string[];
  option?: { name: string; values: string[] };
  /** Per-value stock when the product has an option; `stock` is then their sum. */
  variants?: Variant[];
  stone?: "none" | "pearl" | "zircon" | "emerald" | "ruby";
  bestseller?: boolean;
  isNew?: boolean;
  /** Main photo (the first of `images`). */
  image?: string;
  /** All uploaded photos, main first. */
  images?: string[];
  /** Background tint for the placeholder artwork */
  tint: string;
  stock: number;
  active: boolean;
};

/** Admin-only fields, kept off the storefront. */
export type ProductPrivate = {
  sku?: string;
  /** Weighted average cost per piece (what you paid). */
  costPrice?: number;
  supplier?: string;
  weightGrams?: number;
  /** Flag as low stock at or below this count. */
  lowStockAt: number;
};

export type AdminProduct = Product & ProductPrivate;

export const DEFAULT_LOW_STOCK = 5;

/** Stock still available for one option value (falls back to the product total). */
export function stockFor(p: Pick<Product, "stock" | "variants">, value?: string) {
  if (value && p.variants?.length) return p.variants.find((v) => v.value === value)?.stock ?? 0;
  return p.stock;
}

/** The fields needed to draw a product thumbnail (also stored in the cart). */
export type ProductArtInfo = Pick<Product, "slug" | "name" | "category" | "stone" | "tint" | "image" | "images">;

export type SeedProduct = Omit<Product, "id" | "stock" | "active" | "variants" | "images">;

/** Starter categories, only used by the seed scripts. */
export const seedCategories: Category[] = [
  { slug: "necklaces", name: "Necklaces", blurb: "Pendants, chains and layering pieces" },
  { slug: "earrings", name: "Earrings", blurb: "Huggies, hoops and statement drops" },
  { slug: "rings", name: "Rings", blurb: "Stackable bands and cocktail rings" },
  { slug: "bracelets", name: "Bracelets", blurb: "Cuffs, chains and charm bracelets" },
  { slug: "anklets", name: "Anklets", blurb: "Delicate chains for bare feet" },
];

const ringSizes = { name: "Size", values: ["6", "7", "8", "9"] };
const necklaceLength = { name: "Length", values: ['16"', '18"', '20"'] };

const baseDetails = [
  "18K gold plated over 316L stainless steel",
  "Anti-tarnish protective coating",
  "Hypoallergenic: nickel-free and lead-free",
];

export const seedProducts: SeedProduct[] = [
  {
    slug: "luna-pendant-necklace",
    name: "Luna Pendant Necklace",
    category: "necklaces",
    price: 1299,
    compareAtPrice: 1699,
    short: "A crescent moon on a fine cable chain.",
    description:
      "Our most-loved everyday necklace. A polished crescent pendant hangs from a delicate cable chain, made to be worn alone or layered.",
    details: [...baseDetails, "Pendant: 14 mm", "Lobster clasp with 2\" extender"],
    option: necklaceLength,
    stone: "none",
    bestseller: true,
    tint: "#F3E9DF",
  },
  {
    slug: "pearl-drop-necklace",
    name: "Pearl Drop Necklace",
    category: "necklaces",
    price: 1499,
    short: "A single freshwater-style pearl, softly glowing.",
    description:
      "A single lustrous pearl on a whisper-thin chain. Quietly elegant from desk to dinner.",
    details: [...baseDetails, "Shell pearl: 8 mm", "Adjustable length"],
    option: necklaceLength,
    stone: "pearl",
    isNew: true,
    tint: "#EEE6E1",
  },
  {
    slug: "aura-layered-chain",
    name: "Aura Layered Chain",
    category: "necklaces",
    price: 1799,
    compareAtPrice: 2199,
    short: "Two chains, one clasp, zero tangles.",
    description:
      "A pre-layered paperclip and snake chain duo, joined on a single clasp so the layered look takes seconds.",
    details: [...baseDetails, "Two lengths: 16\" and 18\"", "Single lobster clasp"],
    stone: "none",
    bestseller: true,
    tint: "#F1E4D3",
  },
  {
    slug: "everyday-huggie-hoops",
    name: "Everyday Huggie Hoops",
    category: "earrings",
    price: 899,
    short: "Chunky little hoops you never take off.",
    description:
      "Thick, comfortable huggies with a click-shut hinge. Sleep, shower, repeat. They're built for it.",
    details: [...baseDetails, "Diameter: 12 mm", "Hinged click closure"],
    stone: "none",
    bestseller: true,
    tint: "#F5EBE0",
  },
  {
    slug: "zircon-drop-earrings",
    name: "Zircon Drop Earrings",
    category: "earrings",
    price: 1199,
    short: "A sparkling teardrop for evenings out.",
    description:
      "Brilliant-cut zircon teardrops suspended from slim gold hoops. Catches every light in the room.",
    details: [...baseDetails, "AAA cubic zirconia", "Drop length: 28 mm"],
    stone: "zircon",
    isNew: true,
    tint: "#ECE7EE",
  },
  {
    slug: "pearl-studs",
    name: "Classic Pearl Studs",
    category: "earrings",
    price: 699,
    short: "The pair every jewellery box needs.",
    description:
      "Round pearls set on gold posts. Timeless, light and kind to sensitive ears.",
    details: [...baseDetails, "Pearl: 6 mm", "Butterfly backs"],
    stone: "pearl",
    tint: "#F2ECE6",
  },
  {
    slug: "signet-stack-ring",
    name: "Signet Stack Ring",
    category: "rings",
    price: 999,
    short: "A modern signet with a softly domed face.",
    description:
      "A chunky oval signet that anchors any ring stack. Engraving-ready.",
    details: [...baseDetails, "Face: 10 x 8 mm", "Comfort-fit band"],
    option: ringSizes,
    stone: "none",
    bestseller: true,
    tint: "#F4E7D8",
  },
  {
    slug: "emerald-halo-ring",
    name: "Emerald Halo Ring",
    category: "rings",
    price: 1399,
    compareAtPrice: 1799,
    short: "A green centre stone ringed with sparkle.",
    description:
      "A vivid emerald-green zircon surrounded by a halo of tiny clear stones. Your new statement piece.",
    details: [...baseDetails, "Centre stone: 6 mm", "Lab-made coloured zircon"],
    option: ringSizes,
    stone: "emerald",
    isNew: true,
    tint: "#E5EBE3",
  },
  {
    slug: "twist-band-ring",
    name: "Twist Band Ring",
    category: "rings",
    price: 749,
    short: "A slim rope twist made for stacking.",
    description:
      "A fine twisted band that adds texture to any stack, or stands quietly on its own.",
    details: [...baseDetails, "Band width: 2 mm"],
    option: ringSizes,
    stone: "none",
    tint: "#F3EADF",
  },
  {
    slug: "tennis-bracelet",
    name: "Zircon Tennis Bracelet",
    category: "bracelets",
    price: 1999,
    compareAtPrice: 2499,
    short: "A continuous line of sparkle.",
    description:
      "Prong-set zircons all the way round. Dress it up or wear it with a tee.",
    details: [...baseDetails, "Stone size: 3 mm", "Box clasp with safety latch"],
    stone: "zircon",
    bestseller: true,
    tint: "#EDE8EF",
  },
  {
    slug: "ruby-charm-bracelet",
    name: "Ruby Charm Bracelet",
    category: "bracelets",
    price: 1099,
    short: "A fine chain with a single red heart.",
    description:
      "A dainty chain bracelet with a ruby-red heart charm. A sweet, giftable everyday piece.",
    details: [...baseDetails, "Adjustable 6\" to 7.5\""],
    stone: "ruby",
    tint: "#F3E4E2",
  },
  {
    slug: "beach-anklet",
    name: "Satellite Beach Anklet",
    category: "anklets",
    price: 799,
    short: "Tiny gold beads on a fine chain.",
    description:
      "A satellite-bead chain that sits perfectly on the ankle. Made for sandals and sunshine.",
    details: [...baseDetails, "Adjustable 9\" to 11\""],
    stone: "none",
    isNew: true,
    tint: "#F5EDE2",
  },
];

export function toArtInfo(p: ProductArtInfo): ProductArtInfo {
  return { slug: p.slug, name: p.name, category: p.category, stone: p.stone, tint: p.tint, image: p.image };
}

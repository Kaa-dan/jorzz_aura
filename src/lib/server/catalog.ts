import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_LOW_STOCK, type AdminProduct, type CategorySlug, type Product } from "@/lib/products";
import { collections, type ProductDoc } from "./db";

export const PRODUCTS_TAG = "products";

/** Public fields only: this object is sent to the storefront and to browsers. */
export function toProduct(doc: ProductDoc): Product {
  // Map explicitly so only plain, serialisable values leave the server.
  const images = (doc.images ?? []).filter(Boolean);
  const option = doc.option?.values?.length ? { name: doc.option.name, values: [...doc.option.values] } : undefined;
  const variants = option && doc.variants?.length
    ? option.values.map((value) => ({ value, stock: doc.variants!.find((v) => v.value === value)?.stock ?? 0 }))
    : undefined;
  return {
    id: doc._id.toHexString(),
    slug: doc.slug,
    name: doc.name,
    category: doc.category,
    price: doc.price,
    compareAtPrice: doc.compareAtPrice ?? undefined,
    short: doc.short,
    description: doc.description,
    details: doc.details ?? [],
    option,
    variants,
    stone: doc.stone ?? "none",
    bestseller: !!doc.bestseller,
    isNew: !!doc.isNew,
    image: images[0] || doc.image || undefined,
    images: images.length ? images : undefined,
    tint: doc.tint || "#f4ede3",
    stock: doc.stock ?? 0,
    active: doc.active !== false,
  };
}

/** Everything, including cost and supplier. Admin pages only. */
export function toAdminProduct(doc: ProductDoc): AdminProduct {
  return {
    ...toProduct(doc),
    sku: doc.sku || undefined,
    costPrice: doc.costPrice ?? undefined,
    supplier: doc.supplier || undefined,
    weightGrams: doc.weightGrams ?? undefined,
    lowStockAt: doc.lowStockAt ?? DEFAULT_LOW_STOCK,
  };
}

/** All active products. Cached and shared by every storefront page; admin edits call updateTag(PRODUCTS_TAG). */
export async function getProducts(): Promise<Product[]> {
  "use cache";
  // Long expiry: after a quiet spell visitors get the saved page while it refreshes.
  cacheLife({ stale: 300, revalidate: 3600, expire: 60 * 60 * 24 * 30 });
  cacheTag(PRODUCTS_TAG);
  const { products } = await collections();
  const docs = await products.find({ active: { $ne: false } }).sort({ createdAt: 1, _id: 1 }).toArray();
  return docs.map(toProduct);
}

export async function getProduct(slug: string) {
  return (await getProducts()).find((p) => p.slug === slug);
}

export async function getProductsByCategory(category: CategorySlug) {
  return (await getProducts()).filter((p) => p.category === category);
}

export async function getBestsellers() {
  return (await getProducts()).filter((p) => p.bestseller);
}

export async function getRelated(product: Product, count = 4) {
  const all = await getProducts();
  const same = all.filter((p) => p.category === product.category && p.slug !== product.slug);
  const others = all.filter((p) => p.category !== product.category);
  return [...same, ...others].slice(0, count);
}

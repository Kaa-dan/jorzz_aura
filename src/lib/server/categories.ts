import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Category, Product } from "@/lib/products";
import { getProducts } from "./catalog";
import { collections } from "./db";

export const CATEGORIES_TAG = "categories";

/** Visible categories in the admin's order. Cached; admin edits call updateTag(CATEGORIES_TAG). */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 60 * 60 * 24 * 30 });
  cacheTag(CATEGORIES_TAG);
  const { categories } = await collections();
  const docs = await categories.find({ active: true }).sort({ position: 1, createdAt: 1 }).toArray();
  return docs.map((c) => ({ slug: c.slug, name: c.name, blurb: c.blurb || "", image: c.image || undefined }));
}

export async function getCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug);
}

export type ShopCategory = Category & { count: number; cover: Product };

/** Categories to list on the shop: visible ones with something to sell. Empty ones stay out of menus. */
export async function getShopCategories(): Promise<ShopCategory[]> {
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  return categories.flatMap((c) => {
    const own = products.filter((p) => p.category === c.slug);
    return own.length ? [{ ...c, count: own.length, cover: own.find((p) => p.bestseller) ?? own[0] }] : [];
  });
}

/** Just what menus and filters need, safe to hand to client components. */
export async function getCategoryLinks() {
  return (await getShopCategories()).map(({ slug, name }) => ({ slug, name }));
}

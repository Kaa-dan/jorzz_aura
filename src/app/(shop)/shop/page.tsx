import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionFromUrl, CollectionView } from "@/components/CollectionView";
import { getProducts } from "@/lib/server/catalog";
import { getCategoryLinks } from "@/lib/server/categories";

export const metadata: Metadata = {
  title: "Shop all jewellery",
  description: "Anti-tarnish, hypoallergenic, 18K gold plated jewellery for every day.",
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategoryLinks()]);
  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-10 pt-10 sm:px-8 sm:pt-20">
      <header className="fade-up mb-8 text-center sm:mb-10">
        <p className="eyebrow">The collection</p>
        <h1 className="mt-3 font-serif text-[2.75rem] font-normal leading-none sm:text-7xl">Shop all</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">Everyday demi-fine pieces, made to layer, stack and live in.</p>
      </header>
      {/* Filters come from the URL; the fallback is the full, unfiltered list */}
      <Suspense fallback={<CollectionView products={products} categories={categories} />}>
        <CollectionFromUrl products={products} categories={categories} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CollectionFromUrl, CollectionView } from "@/components/CollectionView";
import { categories, getCategory } from "@/lib/products";
import { getProductsByCategory } from "@/lib/server/catalog";

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[category]">): Promise<Metadata> {
  const category = getCategory((await params).category);
  if (!category) return {};
  return {
    title: category.name,
    description: `${category.blurb}. Anti-tarnish, hypoallergenic and 18K gold plated.`,
  };
}

async function Collection({ params }: { params: PageProps<"/collections/[category]">["params"] }) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  const products = await getProductsByCategory(category.slug);

  return (
    <>
      <header className="fade-up mb-8 text-center sm:mb-10">
        <p className="eyebrow">Collection</p>
        <h1 className="mt-3 font-serif text-[2.75rem] font-normal leading-none sm:text-7xl">{category.name}</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">{category.blurb}.</p>
      </header>
      <Suspense fallback={<CollectionView products={products} active={category.slug} />}>
        <CollectionFromUrl products={products} active={category.slug} />
      </Suspense>
    </>
  );
}

export default function CollectionPage({ params }: PageProps<"/collections/[category]">) {
  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-10 pt-10 sm:px-8 sm:pt-20">
      <Suspense fallback={<div className="h-[70vh]" />}>
        <Collection params={params} />
      </Suspense>
    </div>
  );
}

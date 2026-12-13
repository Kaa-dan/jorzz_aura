import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CollectionFromUrl, CollectionView } from "@/components/CollectionView";
import { getProductsByCategory } from "@/lib/server/catalog";
import { getCategories, getCategory, getCategoryLinks } from "@/lib/server/categories";

// Categories added later in the admin render on first request. Cache Components
// needs at least one entry.
export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.length ? categories.map((c) => ({ category: c.slug })) : [{ category: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/collections/[category]">): Promise<Metadata> {
  const category = await getCategory((await params).category);
  if (!category) return {};
  return {
    title: category.name,
    description: `${category.blurb ? `${category.blurb.replace(/\.$/, "")}. ` : ""}Anti-tarnish, hypoallergenic and 18K gold plated.`,
  };
}

async function Collection({ params }: { params: PageProps<"/collections/[category]">["params"] }) {
  const category = await getCategory((await params).category);
  if (!category) notFound();
  const [products, categories] = await Promise.all([getProductsByCategory(category.slug), getCategoryLinks()]);

  return (
    <>
      <header className="fade-up mb-8 text-center sm:mb-10">
        <p className="eyebrow">Collection</p>
        <h1 className="mt-3 font-serif text-[2.75rem] font-normal leading-none sm:text-7xl">{category.name}</h1>
        {category.blurb && <p className="mx-auto mt-4 max-w-md text-muted">{category.blurb}</p>}
      </header>
      <Suspense fallback={<CollectionView products={products} categories={categories} active={category.slug} />}>
        <CollectionFromUrl products={products} categories={categories} active={category.slug} />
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

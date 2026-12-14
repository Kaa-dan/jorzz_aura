import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToCart } from "@/components/AddToCart";
import { Icon } from "@/components/Icon";
import { ProductArt } from "@/components/ProductArt";
import { Carousel } from "@/components/Carousel";
import { Gallery } from "@/components/Gallery";
import { ProductRow } from "@/components/ProductCard";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { TryOnButton } from "@/components/tryon/TryOnButton";
import { productImages } from "@/lib/renders";
import { toArtInfo } from "@/lib/products";
import { getProduct, getProducts, getRelated } from "@/lib/server/catalog";
import { getCategory } from "@/lib/server/categories";
import { formatPrice, site } from "@/lib/site";

// Prerender every product at build time. Products added later in the admin
// render on first request. Cache Components needs at least one entry.
export async function generateStaticParams() {
  const products = await getProducts();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  return { title: product.name, description: product.description };
}

function Accordion({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group border-b border-line" open={open}>
      <summary className="flex items-center justify-between py-5 text-[0.72rem] uppercase tracking-[0.18em]">
        {title}
        <Icon name="plus" className="h-4 w-4 transition-transform duration-300 group-open:rotate-45" />
      </summary>
      <div className="pb-6 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto grid max-w-[90rem] gap-8 px-5 pt-14 sm:px-8 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div className="-mx-5 aspect-[4/5] animate-pulse bg-cream sm:mx-0 sm:aspect-[5/3] lg:aspect-[4/5]" />
      <div className="space-y-4 pt-4">
        <div className="h-10 w-3/4 animate-pulse bg-cream" />
        <div className="h-6 w-1/4 animate-pulse bg-cream" />
        <div className="h-24 animate-pulse bg-cream" />
      </div>
    </div>
  );
}

// The page reads its URL inside Suspense so navigation can show the
// skeleton instantly while the product streams in.
export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetails params={params} />
    </Suspense>
  );
}

async function ProductDetails({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const category = await getCategory(product.category); // missing when hidden
  const onSale = product.compareAtPrice && product.compareAtPrice > product.price;
  const related = await getRelated(product, 8);
  const art = toArtInfo(product);
  // Photos or renders as they are; the drawn placeholder gets three framings.
  const photos = productImages(product).length;

  // Structured data so Google can show price and availability in results.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: site.name },
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: site.currency,
      availability: `https://schema.org/${product.stock > 0 ? "InStock" : "OutOfStock"}`,
    },
  };

  const slides = Array.from({ length: photos || 3 }, (_, n) => (
    <ProductArt key={n} product={product} variant={n} preload={n === 0} fetchPriority={n === 0 ? "high" : "low"} sizes="(min-width: 1024px) 50vw, 100vw" />
  ));
  const thumbs = slides.map((_, n) => <ProductArt key={n} product={product} variant={n} sizes="80px" />);

  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-10 pt-6 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="mb-4 text-[0.68rem] uppercase tracking-[0.16em] text-muted sm:mb-6">
        <Link href="/" className="inline-block py-1 hover:text-ink">Home</Link>
        <span className="mx-2">/</span>
        {category && (
          <>
            <Link href={`/collections/${category.slug}`} className="inline-block py-1 hover:text-ink">{category.name}</Link>
            <span className="mx-2 hidden sm:inline">/</span>
          </>
        )}
        <span className={`text-ink ${category ? "hidden sm:inline" : ""}`}>{product.name}</span>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-7 sm:gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-12 xl:gap-24">
        <Gallery slides={slides} thumbs={thumbs} label={product.name} />

        <div className="mx-auto w-full max-w-2xl lg:sticky lg:top-24 lg:mx-0 lg:max-w-none lg:self-start lg:pt-4">
          <div className="flex flex-wrap gap-2">
            {product.isNew && <span className="bg-cream px-2 py-1 text-[0.62rem] uppercase tracking-[0.16em]">New arrival</span>}
            {product.bestseller && <span className="bg-cream px-2 py-1 text-[0.62rem] uppercase tracking-[0.16em]">Bestseller</span>}
          </div>
          <h1 className="mt-3 font-serif text-[2.4rem] font-normal leading-[1.05] sm:mt-4 sm:text-5xl">{product.name}</h1>
          <p className="mt-2 text-[0.7rem] uppercase tracking-[0.18em] text-muted">18K gold plated · Anti-tarnish · Hypoallergenic</p>
          <p className="mt-5 flex items-baseline gap-3 text-xl">
            {formatPrice(product.price)}
            {onSale && (
              <>
                <s className="text-base text-muted">{formatPrice(product.compareAtPrice!)}</s>
                <span className="text-xs uppercase tracking-[0.14em] text-gold-dark">
                  Save {Math.round((1 - product.price / product.compareAtPrice!) * 100)}%
                </span>
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">Inclusive of all taxes · Free shipping over {formatPrice(site.freeShippingThreshold)}</p>
          <p className="mt-6 leading-relaxed text-ink/80">{product.description}</p>

          <div className="mt-8">
            <AddToCart slug={product.slug} name={product.name} price={product.price} stock={product.stock} art={art} option={product.option} variants={product.variants} />
          </div>
          <TryOnButton slug={product.slug} name={product.name} price={product.price} art={art} option={product.option} />

          <ul className="mt-8 grid grid-cols-3 border-y border-line py-5 text-center text-[0.6rem] uppercase tracking-[0.12em] sm:text-[0.65rem] sm:tracking-[0.14em]">
            {[
              ["shield", "Won't tarnish"],
              ["leaf", "Skin-safe"],
              ["gift", "Gift-ready"],
            ].map(([icon, label]) => (
              <li key={label} className="flex flex-col items-center gap-2">
                <Icon name={icon as "shield"} className="h-6 w-6 text-gold-dark" />
                {label}
              </li>
            ))}
          </ul>

          <div>
            <Accordion title="Details & materials" open>
              <ul className="list-disc space-y-1 pl-5">
                {product.details.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </Accordion>
            <Accordion title="Care">
              Wipe with a soft cloth after wearing. Store in the Jorzz Aura pouch, away from other
              pieces. It&apos;s anti-tarnish, but skipping harsh chemicals and chlorine keeps the
              shine longest. <Link href="/care" className="underline underline-offset-4">Full care guide</Link>
            </Accordion>
            <Accordion title="Shipping & returns">
              Free shipping on orders over {formatPrice(site.freeShippingThreshold)}, otherwise {formatPrice(site.shippingFee)}.
              Dispatched within 1–2 business days. Easy 7-day returns on
              unworn pieces in original packaging.
            </Accordion>
            <Accordion title="Gifting">
              Every order arrives in our signature Jorzz Aura box with a care pouch, ready to give.
              Prices are never printed on the packaging.
            </Accordion>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="pt-20 sm:pt-28">
          <div className="mb-8 text-center sm:mb-10">
            <p className="eyebrow">Complete the look</p>
            <h2 className="mt-3 font-serif text-[2.1rem] font-normal leading-tight sm:text-5xl">Pairs beautifully with</h2>
          </div>
          <Carousel label="Related pieces">
            <ProductRow products={related} />
          </Carousel>
        </section>
      )}

      <RecentlyViewed current={{ slug: product.slug, name: product.name, price: product.price, art }} />
    </div>
  );
}

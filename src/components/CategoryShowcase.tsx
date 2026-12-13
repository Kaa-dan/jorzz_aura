import Image from "next/image";
import Link from "next/link";
import type { ShopCategory } from "@/lib/server/categories";
import { Carousel } from "./Carousel";
import { Icon } from "./Icon";
import { ProductArt } from "./ProductArt";

const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;

function Cover({ category: c, sizes }: { category: ShopCategory; sizes: string }) {
  return (
    <div className="relative h-full w-full transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-[1.05]">
      {c.image ? <Image src={c.image} alt="" fill sizes={sizes} className="object-cover" /> : <ProductArt product={c.cover} sizes={sizes} />}
    </div>
  );
}

function Tile({ category: c, aspect, sizes }: { category: ShopCategory; aspect: string; sizes: string }) {
  return (
    <Link href={`/collections/${c.slug}`} className="group block">
      <div className={`img-fade relative overflow-hidden bg-cream ${aspect}`}>
        <Cover category={c} sizes={sizes} />
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words font-serif text-2xl">{c.name}</p>
        <span className="text-xs text-muted" aria-label={pieces(c.count)}>{c.count}</span>
      </div>
      <p className="mt-1 flex items-center gap-2 text-[0.68rem] uppercase tracking-[0.18em] text-muted transition-colors group-hover:text-ink">
        Shop now <Icon name="arrow" className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-x-1" />
      </p>
    </Link>
  );
}

/** One category: a wide feature, so a lone tile never sits in an empty row. */
function Feature({ category: c }: { category: ShopCategory }) {
  return (
    <Link href={`/collections/${c.slug}`} className="group grid overflow-hidden bg-cream lg:grid-cols-[1.2fr_1fr]">
      <div className="img-fade relative aspect-[4/5] overflow-hidden sm:aspect-[4/3]">
        <Cover category={c} sizes="(min-width: 1024px) 55vw, 100vw" />
      </div>
      <div className="flex flex-col justify-center px-5 py-10 sm:px-12 sm:py-12 lg:px-16">
        <p className="eyebrow">The collection · {pieces(c.count)}</p>
        <h2 className="mt-4 break-words font-serif text-5xl font-normal leading-[1.05] sm:text-6xl">{c.name}</h2>
        {c.blurb && <p className="mt-5 max-w-sm leading-relaxed text-muted">{c.blurb}</p>}
        <span className="btn btn-dark mt-8 self-start max-sm:self-stretch sm:mt-9">Shop {c.name}</span>
      </div>
    </Link>
  );
}

/** "Shop by category" on the home page. The layout follows how many categories there are. */
export function CategoryShowcase({ categories }: { categories: ShopCategory[] }) {
  const n = categories.length;
  if (!n) return null;

  return (
    <section aria-label="Shop by category" className="reveal mx-auto max-w-[90rem] px-5 pt-16 sm:px-8 sm:pt-24">
      {n === 1 ? (
        <Feature category={categories[0]} />
      ) : (
        <>
          <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
            <p className="eyebrow">Shop by category</p>
            <h2 className="mt-3 font-serif text-[2.1rem] font-normal leading-tight sm:text-5xl">Find your everyday piece</h2>
          </div>
          {n === 2 ? (
            <ul className="grid grid-cols-2 gap-3 sm:gap-6">
              {categories.map((c) => (
                <li key={c.slug} className="min-w-0">
                  <Tile category={c} aspect="aspect-[3/4] sm:aspect-square lg:aspect-[5/4]" sizes="50vw" />
                </li>
              ))}
            </ul>
          ) : n <= 4 ? (
            <ul className={`no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:gap-5 sm:px-0 ${n === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
              {categories.map((c) => (
                <li key={c.slug} className="w-[62%] shrink-0 snap-start sm:w-auto">
                  <Tile category={c} aspect="aspect-[3/4]" sizes={n === 3 ? "(min-width: 640px) 33vw, 62vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 62vw"} />
                </li>
              ))}
            </ul>
          ) : (
            <Carousel label="Categories">
              {categories.map((c) => (
                <li key={c.slug} className="w-[62%] shrink-0 snap-start sm:w-[calc((100%-3rem)/2.5)] lg:w-[calc((100%-6rem)/5)]">
                  <Tile category={c} aspect="aspect-[3/4]" sizes="(min-width: 1024px) 20vw, (min-width: 640px) 40vw, 62vw" />
                </li>
              ))}
            </Carousel>
          )}
        </>
      )}
    </section>
  );
}

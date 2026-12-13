"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CategoryLink, ProductArtInfo } from "@/lib/products";
import { formatPrice } from "@/lib/site";
import { Icon } from "./Icon";
import { ProductArt } from "./ProductArt";

export type SearchItem = {
  slug: string;
  name: string;
  price: number;
  category: string;
  stone?: string;
  art: ProductArtInfo;
};

const popular = ["Pearl", "Hoops", "Huggies", "Ring", "Chain", "Zircon"];

function matches(it: SearchItem, terms: string[]) {
  const hay = `${it.name} ${it.category} ${it.stone ?? ""}`.toLowerCase();
  return terms.every((t) => hay.includes(t.replace(/s$/, "")));
}

/** Search icon that opens a full-width instant search over the catalogue. */
export function SearchButton({ items, categories }: { items: SearchItem[]; categories: CategoryLink[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const results = useMemo(() => {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return items.slice(0, 4);
    return items.filter((it) => matches(it, terms));
  }, [q, items]);
  // Only suggest words that find something.
  const suggestions = useMemo(() => popular.filter((s) => items.some((it) => matches(it, [s.toLowerCase()]))), [items]);

  const close = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="p-2.5 transition-colors hover:text-gold-dark" aria-label="Search">
        <Icon name="search" className="h-[1.35rem] w-[1.35rem]" />
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Search">
          <div className="overlay-in absolute inset-0 bg-ink/40" onClick={close} />
          <div className="drop-in relative h-dvh overflow-y-auto overscroll-contain bg-ivory sm:h-auto sm:max-h-[88dvh]">
            <div className="mx-auto max-w-[90rem] px-5 pb-12 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
              <div className="sticky top-0 z-10 -mx-5 flex items-center gap-3 border-b border-ink bg-ivory px-5 py-3 sm:static sm:mx-0 sm:gap-4 sm:px-0 sm:pt-0">
                <Icon name="search" className="h-6 w-6 shrink-0 text-muted" />
                <label htmlFor="site-search" className="sr-only">Search jewellery</label>
                <input
                  ref={input}
                  id="site-search"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by name or stone…"
                  enterKeyHint="search"
                  className="min-w-0 flex-1 bg-transparent font-serif text-2xl outline-none placeholder:text-muted/70 sm:text-4xl"
                  autoComplete="off"
                />
                <button type="button" onClick={close} className="-mr-2 p-2" aria-label="Close search">
                  <Icon name="close" className="h-6 w-6" />
                </button>
              </div>

              <div className="no-scrollbar -mx-5 mt-5 flex items-center gap-2 overflow-x-auto px-5 text-xs sm:mx-0 sm:mt-6 sm:flex-wrap sm:px-0">
                <span className="mr-2 shrink-0 uppercase tracking-[0.18em] text-muted">Popular</span>
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => setQ(s)} className="shrink-0 rounded-full border border-line px-3.5 py-2 transition-colors hover:border-ink">
                    {s}
                  </button>
                ))}
                {categories.map((c) => (
                  <Link key={c.slug} href={`/collections/${c.slug}`} onClick={close} className="shrink-0 rounded-full border border-line px-3.5 py-2 transition-colors hover:border-ink">
                    {c.name}
                  </Link>
                ))}
              </div>

              <p className="eyebrow mt-8 sm:mt-10" aria-live="polite">
                {q.trim() ? `${results.length} ${results.length === 1 ? "result" : "results"}` : "Trending now"}
              </p>
              {results.length ? (
                <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-6">
                  {results.slice(0, 12).map((it) => (
                    <li key={it.slug}>
                      <Link href={`/products/${it.slug}`} onClick={close} className="group block">
                        <div className="relative aspect-[4/5] overflow-hidden bg-cream">
                          <div className="relative h-full w-full transition-transform duration-700 group-hover:scale-105">
                            <ProductArt product={it.art} sizes="(min-width: 1024px) 15vw, 45vw" />
                          </div>
                        </div>
                        <p className="mt-3 line-clamp-2 font-serif text-base leading-tight sm:text-lg">{it.name}</p>
                        <p className="mt-0.5 text-sm text-muted">{formatPrice(it.price)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 text-muted">
                  Nothing matches “{q}”. Try a stone or a category, or{" "}
                  <Link href="/shop" onClick={close} className="underline underline-offset-4">browse everything</Link>.
                </p>
              )}
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

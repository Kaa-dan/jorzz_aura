"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductArtInfo } from "@/lib/products";
import { formatPrice } from "@/lib/site";
import { ProductArt } from "./ProductArt";

type Seen = { slug: string; name: string; price: number; art: ProductArtInfo };
const KEY = "jorzz-aura-recent";

/** Records this product as viewed and lists the others seen before it. */
export function RecentlyViewed({ current }: { current: Seen }) {
  const [items, setItems] = useState<Seen[]>([]);

  useEffect(() => {
    let list: Seen[] = [];
    try {
      list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {}
    const others = list.filter((s) => s.slug !== current.slug);
    try {
      localStorage.setItem(KEY, JSON.stringify([current, ...others].slice(0, 9)));
    } catch {}
    const id = requestAnimationFrame(() => setItems(others.slice(0, 6)));
    return () => cancelAnimationFrame(id);
  }, [current]);

  if (!items.length) return null;

  return (
    <section className="pt-20 sm:pt-24">
      <h2 className="mb-6 font-serif text-3xl font-normal sm:mb-8">Recently viewed</h2>
      <ul className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-5 sm:px-0 lg:grid-cols-6 lg:gap-6">
        {items.map((s) => (
          <li key={s.slug} className="w-[38%] shrink-0 sm:w-auto">
            <Link href={`/products/${s.slug}`} className="group block">
              <div className="relative aspect-[4/5] overflow-hidden bg-cream">
                <div className="relative h-full w-full transition-transform duration-700 group-hover:scale-105">
                  <ProductArt product={s.art} sizes="(min-width: 1024px) 15vw, 40vw" />
                </div>
              </div>
              <p className="mt-3 line-clamp-2 font-serif text-base leading-tight">{s.name}</p>
              <p className="text-sm text-muted">{formatPrice(s.price)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

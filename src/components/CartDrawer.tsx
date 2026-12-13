"use client";

import Link from "next/link";
import { useEffect } from "react";
import { addToCart, setCartOpen, useCart } from "@/lib/cart-store";
import type { ProductArtInfo } from "@/lib/products";
import { formatPrice, site } from "@/lib/site";
import { CartLines } from "./CartLines";
import { Icon } from "./Icon";
import { ProductArt } from "./ProductArt";

export type Suggestion = {
  slug: string;
  name: string;
  price: number;
  art: ProductArtInfo;
  option?: { name: string; values: string[] };
};

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const left = site.freeShippingThreshold - subtotal;
  const pct = Math.min(100, (subtotal / site.freeShippingThreshold) * 100);
  return (
    <div>
      <p className="text-sm">
        {left > 0 ? (
          <>You&apos;re <strong className="font-medium">{formatPrice(left)}</strong> away from free shipping</>
        ) : (
          <>You&apos;ve unlocked <strong className="font-medium">free shipping</strong></>
        )}
      </p>
      <div className="mt-2.5 h-[3px] bg-line">
        <div className="h-full bg-gold-dark transition-all duration-700 ease-[var(--ease-lux)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CartDrawer({ suggestions = [] }: { suggestions?: Suggestion[] }) {
  const { open, lines, subtotal, count } = useCart();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCartOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const inBag = new Set(lines.map((l) => l.slug));
  const extras = suggestions.filter((s) => !inBag.has(s.slug)).slice(0, 3);
  const close = () => setCartOpen(false);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="overlay-in absolute inset-0 bg-ink/40" onClick={close} />
      <aside className="drawer-r absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-ivory shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
          <h2 className="font-serif text-2xl">
            Your bag <span className="text-base text-muted">({count})</span>
          </h2>
          <button type="button" onClick={close} aria-label="Close bag" className="-mr-2 p-2" autoFocus>
            <Icon name="close" className="h-6 w-6" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <Icon name="bag" className="h-10 w-10 text-gold-dark" />
            <p className="font-serif text-3xl">Your bag is empty</p>
            <p className="text-sm text-muted">Find a little something that glows.</p>
            <Link href="/shop" className="btn btn-dark mt-4" onClick={close}>
              Start shopping
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-line bg-cream/60 px-5 py-4 sm:px-6">
              <FreeShippingBar subtotal={subtotal} />
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="px-5 sm:px-6">
                <CartLines lines={lines} />
              </div>
              {extras.length > 0 && (
                <div className="border-t border-line px-5 py-6 sm:px-6">
                  <p className="eyebrow">Complete your look</p>
                  <ul className="mt-4 space-y-4">
                    {extras.map((s) => (
                      <li key={s.slug} className="flex items-center gap-4">
                        <Link href={`/products/${s.slug}`} onClick={close} className="relative h-20 w-16 shrink-0 overflow-hidden bg-cream">
                          <ProductArt product={s.art} sizes="64px" />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={`/products/${s.slug}`} onClick={close} className="block truncate font-serif text-lg leading-tight">
                            {s.name}
                          </Link>
                          <p className="text-sm text-muted">{formatPrice(s.price)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            addToCart({ slug: s.slug, name: s.name, price: s.price, art: s.art, optionName: s.option?.name, optionValue: s.option?.values[0] })
                          }
                          className="min-h-10 shrink-0 border border-ink px-3.5 py-2 text-[0.65rem] uppercase tracking-[0.16em] transition-colors hover:bg-ink hover:text-ivory"
                          aria-label={`Add ${s.name}${s.option ? `, ${s.option.name} ${s.option.values[0]}` : ""}`}
                        >
                          Add
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="pb-safe space-y-3 border-t border-line px-5 pt-4 sm:px-6 sm:pt-5">
              <div className="flex justify-between text-base">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <p className="text-xs text-muted">Shipping calculated at checkout. Pay by Google Pay after you order.</p>
              <Link href="/checkout" className="btn btn-dark w-full" onClick={close}>
                <Icon name="lock" className="h-4 w-4" /> Checkout
              </Link>
              <Link href="/cart" className="block py-1 text-center text-[0.7rem] uppercase tracking-[0.18em] text-muted underline-offset-4 hover:text-ink hover:underline" onClick={close}>
                View full bag
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

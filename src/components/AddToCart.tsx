"use client";

import { useEffect, useRef, useState } from "react";
import { addToCart } from "@/lib/cart-store";
import { stockFor, type ProductArtInfo, type Variant } from "@/lib/products";
import { formatPrice } from "@/lib/site";
import { Icon } from "./Icon";

type Props = {
  slug: string;
  name: string;
  price: number;
  stock: number;
  art: ProductArtInfo;
  option?: { name: string; values: string[] };
  variants?: Variant[];
};

function addDays(d: Date, n: number) {
  const x = new Date(d);
  let left = n;
  while (left > 0) {
    x.setDate(x.getDate() + 1);
    if (x.getDay() !== 0) left--; // no Sunday deliveries
  }
  return x;
}

/** Options, quantity and add-to-bag, plus a sticky bar on small screens. */
export function AddToCart({ slug, name, price, stock, art, option, variants }: Props) {
  const left = (v?: string) => stockFor({ stock, variants }, v);
  const [choice, setChoice] = useState(option?.values.find((v) => left(v) > 0) ?? option?.values[0]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const [eta, setEta] = useState<string | null>(null);
  const main = useRef<HTMLButtonElement>(null);

  // Delivery window is worked out in the browser, in the shopper's time zone.
  useEffect(() => {
    const now = new Date();
    const fmt = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    const id = requestAnimationFrame(() => setEta(`${fmt(addDays(now, 3))} – ${fmt(addDays(now, 6))}`));
    return () => cancelAnimationFrame(id);
  }, []);

  // Show the sticky bar once the main button scrolls out of view, and get it
  // out of the way again when the footer arrives so it never covers it.
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    let past = false;
    let atFooter = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === el) past = !e.isIntersecting && e.boundingClientRect.top < 0;
        else atFooter = e.isIntersecting;
      }
      setShowBar(past && !atFooter);
    });
    io.observe(el);
    const footer = document.querySelector("footer");
    if (footer) io.observe(footer);
    return () => io.disconnect();
  }, []);

  const add = () => {
    addToCart({ slug, name, price, art, optionName: option?.name, optionValue: option ? choice : undefined }, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  const soldOut = stock <= 0;
  const choiceStock = left(choice);
  const choiceOut = !soldOut && choiceStock <= 0;
  const max = Math.max(1, Math.min(choiceStock, 10));

  return (
    <div className="space-y-6">
      {option && (
        <fieldset>
          <legend className="mb-3 flex w-full justify-between text-[0.72rem] uppercase tracking-[0.18em]">
            <span>
              {option.name}: <span className="text-muted">{choice}{choiceOut ? " · sold out" : ""}</span>
            </span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {option.values.map((v) => {
              const out = left(v) <= 0;
              return (
                <label
                  key={v}
                  className={`relative flex h-11 min-w-12 cursor-pointer items-center justify-center border px-4 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${
                    choice === v ? "border-ink bg-ink text-ivory" : out ? "border-line text-muted/70 line-through decoration-muted/60" : "border-line hover:border-ink"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${slug}-option`}
                    value={v}
                    checked={choice === v}
                    onChange={() => {
                      setChoice(v);
                      setQty((q) => Math.max(1, Math.min(q, left(v), 10)));
                    }}
                    className="sr-only"
                    aria-describedby={out ? `${slug}-${v}-out` : undefined}
                  />
                  {v}
                  {out && <span id={`${slug}-${v}-out`} className="sr-only">sold out</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {soldOut || choiceOut ? (
        <button type="button" className="btn w-full cursor-not-allowed bg-line text-muted" disabled>
          {soldOut ? "Sold out" : `${option?.name ?? "This option"} ${choice} is sold out`}
        </button>
      ) : (
        <div className="flex gap-3">
          <div className="flex shrink-0 items-center border border-line">
            <button type="button" className="h-full px-3 py-3 disabled:opacity-30" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">
              <Icon name="minus" className="h-3.5 w-3.5" />
            </button>
            <span className="w-7 text-center text-sm" aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</span>
            <button type="button" className="h-full px-3 py-3 disabled:opacity-30" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max} aria-label="Increase quantity">
              <Icon name="plus" className="h-3.5 w-3.5" />
            </button>
          </div>
          <button ref={main} type="button" className="btn btn-dark min-w-0 flex-1 whitespace-nowrap" onClick={add}>
            {added ? (
              <>
                <Icon name="check" className="h-4 w-4" /> Added to bag
              </>
            ) : (
              <>Add to bag<span className="max-[379px]:hidden"> · {formatPrice(price * qty)}</span></>
            )}
          </button>
        </div>
      )}

      {!soldOut && (
        <div className="space-y-2 text-sm">
          {!choiceOut && choiceStock <= 5 && (
            <p className="flex items-center gap-2 text-gold-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-dark" /> Only {choiceStock} left{choice ? ` in ${option?.name.toLowerCase()} ${choice}` : " in stock"}
            </p>
          )}
          <p className="flex items-center gap-2 text-muted">
            <Icon name="truck" className="h-4 w-4 text-ink" />
            {eta ? <>Estimated delivery <span className="text-ink">{eta}</span></> : "Dispatched in 1–2 business days"}
          </p>
        </div>
      )}

      {/* Sticky bar for small screens */}
      {!soldOut && (
        <div
          className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-8 transition-transform duration-500 ease-[var(--ease-lux)] lg:hidden ${
            showBar ? "translate-y-0" : "translate-y-full"
          }`}
          aria-hidden={!showBar}
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-lg leading-tight">{name}</p>
              <p className="text-xs text-muted">
                {formatPrice(price)}
                {choice ? ` · ${option?.name} ${choice}` : ""}
              </p>
            </div>
            <button type="button" className="btn btn-dark shrink-0 px-5 disabled:bg-line disabled:text-muted" onClick={add} disabled={choiceOut} tabIndex={showBar ? 0 : -1}>
              {added ? "Added" : "Add to bag"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

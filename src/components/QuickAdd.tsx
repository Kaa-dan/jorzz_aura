"use client";

import { useState } from "react";
import { addToCart } from "@/lib/cart-store";
import { stockFor, type ProductArtInfo, type Variant } from "@/lib/products";
import { Icon } from "./Icon";

type Props = {
  slug: string;
  name: string;
  price: number;
  art: ProductArtInfo;
  option?: { name: string; values: string[] };
  variants?: Variant[];
};

/**
 * Add to bag from a product card. Slides up on hover with a mouse; on touch
 * screens (phones and tablets alike) a small + button opens it. Pieces with sizes show the sizes.
 */
export function QuickAdd({ slug, name, price, art, option, variants }: Props) {
  const [open, setOpen] = useState(false);
  const add = (value?: string) => {
    addToCart({ slug, name, price, art, optionName: option?.name, optionValue: value });
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (option ? setOpen((o) => !o) : add())}
        className="absolute bottom-2 right-2 flex h-10 w-10 sm:bottom-3 sm:right-3 items-center justify-center rounded-full bg-ivory/95 shadow-sm transition-transform active:scale-95 pointer-fine:hidden"
        aria-label={`Quick add ${name}`}
        aria-expanded={option ? open : undefined}
      >
        <Icon name={open ? "close" : "plus"} className="h-4 w-4" />
      </button>
      <div
        className={`absolute inset-x-2 bottom-14 bg-ivory/95 backdrop-blur sm:inset-x-3 sm:bottom-15 pointer-fine:bottom-3 transition-all duration-500 ease-[var(--ease-lux)] ${
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
        } pointer-fine:pointer-events-none pointer-fine:visible pointer-fine:translate-y-3 pointer-fine:opacity-0 pointer-fine:group-focus-within:pointer-events-auto pointer-fine:group-hover:pointer-events-auto pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100 ${open ? "" : "invisible"}`}
      >
        {option ? (
          <div className="p-3">
            <p className="text-center text-[0.65rem] uppercase tracking-[0.18em] text-muted">Quick add · {option.name}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {option.values.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => add(v)}
                  disabled={stockFor({ stock: 1, variants }, v) <= 0}
                  className="min-h-9 min-w-10 border border-line px-2.5 py-1.5 text-xs transition-colors hover:border-ink hover:bg-ink hover:text-ivory disabled:pointer-events-none disabled:text-muted/60 disabled:line-through"
                  aria-label={`Add ${name}, ${option.name} ${v}${stockFor({ stock: 1, variants }, v) <= 0 ? " (sold out)" : ""}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => add()}
            className="w-full py-3 text-[0.7rem] uppercase tracking-[0.2em] transition-colors hover:bg-ink hover:text-ivory"
          >
            Quick add
          </button>
        )}
      </div>
    </>
  );
}

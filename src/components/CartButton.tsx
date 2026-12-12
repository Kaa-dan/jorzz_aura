"use client";

import { setCartOpen, useCart } from "@/lib/cart-store";
import { Icon } from "./Icon";

export function CartButton() {
  const { count } = useCart();
  return (
    <button
      type="button"
      onClick={() => setCartOpen(true)}
      className="relative p-2.5 transition-colors hover:text-gold-dark"
      aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}
    >
      <Icon name="bag" className="h-[1.4rem] w-[1.4rem]" />
      {count > 0 && (
        <span className="absolute right-0.5 top-1 flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-ink px-1 text-[0.6rem] text-ivory">
          {count}
        </span>
      )}
    </button>
  );
}

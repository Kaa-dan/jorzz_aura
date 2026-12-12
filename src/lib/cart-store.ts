"use client";

import { useSyncExternalStore } from "react";
import type { ProductArtInfo } from "./products";

// Client-side bag kept in localStorage. It is only a wish list of slugs,
// options and quantities: checkout re-prices and re-validates on the server.

export type CartLine = {
  key: string;
  slug: string;
  name: string;
  /** Display price only; the server re-prices everything at checkout. */
  price: number;
  optionName?: string;
  optionValue?: string;
  art: ProductArtInfo;
  qty: number;
};

type CartState = { lines: CartLine[]; open: boolean };

const STORAGE_KEY = "jorzz-aura-cart-v2";
const serverState: CartState = { lines: [], open: false };

let state: CartState = serverState;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...state, lines: JSON.parse(raw) as CartLine[] };
  } catch {
    // Ignore unreadable storage; start with an empty cart.
  }
}

function setState(next: CartState) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.lines));
  } catch {
    // Storage full or blocked: the cart still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  load();
  return state;
}

export function useCart() {
  const cart = useSyncExternalStore(subscribe, getSnapshot, () => serverState);
  const count = cart.lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = cart.lines.reduce((n, l) => n + l.qty * l.price, 0);
  return { ...cart, count, subtotal };
}

export function addToCart(item: Omit<CartLine, "key" | "qty">, qty = 1) {
  const key = `${item.slug}::${item.optionValue ?? ""}`;
  const existing = state.lines.find((l) => l.key === key);
  const lines = existing
    ? state.lines.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
    : [...state.lines, { ...item, key, qty }];
  setState({ lines, open: true });
}

export function setQty(key: string, qty: number) {
  const lines =
    qty <= 0
      ? state.lines.filter((l) => l.key !== key)
      : state.lines.map((l) => (l.key === key ? { ...l, qty } : l));
  setState({ ...state, lines });
}

export function removeLine(key: string) {
  setQty(key, 0);
}

export function clearCart() {
  setState({ lines: [], open: false });
}

export function setCartOpen(open: boolean) {
  setState({ ...state, open });
}

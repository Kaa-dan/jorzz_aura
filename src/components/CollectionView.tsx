"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CategoryLink, CategorySlug, Product } from "@/lib/products";
import { formatPrice } from "@/lib/site";
import { Icon } from "./Icon";
import { ProductGrid } from "./ProductCard";

const sorts = {
  featured: "Featured",
  new: "New arrivals",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
} as const;
type SortKey = keyof typeof sorts;

const editLabels: Record<string, string> = {
  bestsellers: "Bestsellers",
  new: "New arrivals",
  gifts: "Gifts under ₹1,500",
  sale: "On sale",
};

const stones = [
  { key: "none", label: "Plain gold" },
  { key: "pearl", label: "Pearl" },
  { key: "zircon", label: "Zircon" },
  { key: "emerald", label: "Emerald" },
  { key: "ruby", label: "Ruby" },
];

const prices = [
  { key: "under-1000", label: `Under ${formatPrice(1000)}`, test: (p: number) => p < 1000 },
  { key: "1000-1500", label: `${formatPrice(1000)} – ${formatPrice(1500)}`, test: (p: number) => p >= 1000 && p <= 1500 },
  { key: "over-1500", label: `Over ${formatPrice(1500)}`, test: (p: number) => p > 1500 },
];

type State = { edit?: string; stone: string[]; price?: string; instock: boolean; sort: SortKey };

function parse(sp: URLSearchParams | null): State {
  const sort = sp?.get("sort") as SortKey | null;
  return {
    edit: sp?.get("edit") ?? undefined,
    stone: sp?.get("stone")?.split(",").filter(Boolean) ?? [],
    price: sp?.get("price") ?? undefined,
    instock: sp?.get("instock") === "1",
    sort: sort && sort in sorts ? sort : "featured",
  };
}

function apply(products: Product[], s: State) {
  let list = products.filter((p) => {
    if (s.edit === "bestsellers" && !p.bestseller) return false;
    if (s.edit === "new" && !p.isNew) return false;
    if (s.edit === "gifts" && p.price >= 1500) return false;
    if (s.edit === "sale" && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
    if (s.stone.length && !s.stone.includes(p.stone ?? "none")) return false;
    if (s.price && !prices.find((x) => x.key === s.price)?.test(p.price)) return false;
    if (s.instock && p.stock <= 0) return false;
    return true;
  });
  if (s.sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
  if (s.sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
  if (s.sort === "new") list = [...list].sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
  return list;
}

/** Collection page body that reads its filters from the URL. */
export function CollectionFromUrl(props: { products: Product[]; categories: CategoryLink[]; active?: CategorySlug }) {
  return <CollectionView {...props} search={useSearchParams()} />;
}

export function CollectionView({
  products,
  categories,
  active,
  search = null,
}: {
  products: Product[];
  categories: CategoryLink[];
  active?: CategorySlug;
  search?: URLSearchParams | null;
}) {
  const state = parse(search);
  const list = useMemo(() => apply(products, state), [products, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cols, setCols] = useState<3 | 4>(4);
  const [drawer, setDrawer] = useState(false);

  // Filters live in the URL so a filtered view can be shared or bookmarked.
  const set = (patch: Partial<State>) => {
    const next = { ...state, ...patch };
    const sp = new URLSearchParams();
    if (next.edit) sp.set("edit", next.edit);
    if (next.stone.length) sp.set("stone", next.stone.join(","));
    if (next.price) sp.set("price", next.price);
    if (next.instock) sp.set("instock", "1");
    if (next.sort !== "featured") sp.set("sort", next.sort);
    const q = sp.toString();
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  };

  const chips = [
    ...(state.edit ? [{ label: editLabels[state.edit] ?? state.edit, clear: () => set({ edit: undefined }) }] : []),
    ...state.stone.map((k) => ({ label: stones.find((s) => s.key === k)?.label ?? k, clear: () => set({ stone: state.stone.filter((x) => x !== k) }) })),
    ...(state.price ? [{ label: prices.find((p) => p.key === state.price)?.label ?? "", clear: () => set({ price: undefined }) }] : []),
    ...(state.instock ? [{ label: "In stock", clear: () => set({ instock: false }) }] : []),
  ];
  const filterCount = chips.length;

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const keep = search?.toString() ? `?${search.toString()}` : "";
  const pill = (on: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-[0.7rem] uppercase tracking-[0.16em] transition-colors ${
      on ? "border-ink bg-ink text-ivory" : "border-line hover:border-ink"
    }`;
  const check = "h-4 w-4 accent-[var(--color-ink)]";

  return (
    <>
      {/* With a single category there is nothing to switch between */}
      {categories.length > 1 && <nav aria-label="Categories" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        <Link href={`/shop${keep}`} className={pill(!active)} aria-current={!active ? "page" : undefined}>All</Link>
        {categories.map((c) => (
          <Link key={c.slug} href={`/collections/${c.slug}${keep}`} className={pill(active === c.slug)} aria-current={active === c.slug ? "page" : undefined}>
            {c.name}
          </Link>
        ))}
      </nav>}

      {/* Toolbar sticks under the header while browsing */}
      <div className="sticky top-16 z-20 -mx-5 mt-6 border-y sm:mt-8 border-line bg-ivory/95 px-5 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex h-14 items-center justify-between gap-4 text-[0.72rem] uppercase tracking-[0.16em]">
          <button type="button" onClick={() => setDrawer(true)} className="-ml-2 flex h-11 items-center gap-2 px-2" aria-haspopup="dialog">
            <Icon name="filter" className="h-4 w-4" />
            Filter{filterCount ? ` (${filterCount})` : ""}
          </button>
          <span className="normal-case tracking-normal text-muted" aria-live="polite">
            {list.length} {list.length === 1 ? "piece" : "pieces"}
          </span>
          <div className="flex items-center gap-4">
            <label className="relative flex h-11 items-center gap-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold">
              <span className="hidden sm:inline">Sort</span>
              <span className="flex items-center gap-1.5 text-ink" aria-hidden>
                <span className="max-w-[9.5rem] truncate">{sorts[state.sort]}</span>
                <Icon name="chevron" className="h-3.5 w-3.5 shrink-0" />
              </span>
              <select
                value={state.sort}
                onChange={(e) => set({ sort: e.target.value as SortKey })}
                className="absolute inset-0 cursor-pointer text-base opacity-0"
                aria-label="Sort by"
              >
                {Object.entries(sorts).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </label>
            <div className="hidden items-center gap-1 border-l border-line pl-4 lg:flex">
              {([3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCols(n)}
                  className={`p-1.5 ${cols === n ? "text-ink" : "text-muted/60 hover:text-ink"}`}
                  aria-label={`${n} per row`}
                  aria-pressed={cols === n}
                >
                  <Icon name={n === 3 ? "grid2" : "grid4"} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button key={c.label} type="button" onClick={c.clear} className="flex min-h-9 items-center gap-2 bg-cream px-3 py-1.5 text-xs transition-colors hover:bg-blush" aria-label={`Remove filter ${c.label}`}>
              {c.label}
              <Icon name="close" className="h-3 w-3" />
            </button>
          ))}
          <button type="button" onClick={() => set({ edit: undefined, stone: [], price: undefined, instock: false })} className="ml-2 min-h-9 px-1 text-xs underline underline-offset-4">
            Clear all
          </button>
        </div>
      )}

      <div className="mt-8 sm:mt-10">
        {list.length ? (
          <ProductGrid products={list} cols={cols} />
        ) : (
          <div className="py-24 text-center">
            <p className="font-serif text-3xl">Nothing here just yet</p>
            <p className="mt-3 text-muted">Try removing a filter to see more pieces.</p>
            <button type="button" onClick={() => set({ edit: undefined, stone: [], price: undefined, instock: false })} className="btn btn-outline mt-8">
              Clear filters
            </button>
          </div>
        )}
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="overlay-in absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <aside className="drawer-r absolute inset-y-0 right-0 flex w-full flex-col bg-ivory sm:max-w-sm">
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6 sm:py-5">
              <h2 className="font-serif text-2xl">Filter</h2>
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close filters" className="-mr-2 p-2" autoFocus>
                <Icon name="close" className="h-6 w-6" />
              </button>
            </div>
            <div className="flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 py-6 text-sm sm:px-6">
              <fieldset>
                <legend className="eyebrow mb-2">Edit</legend>
                <div>
                  {Object.entries(editLabels).map(([k, label]) => (
                    <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input type="radio" name="edit" className={check} checked={state.edit === k} onChange={() => set({ edit: k })} />
                      {label}
                    </label>
                  ))}
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input type="radio" name="edit" className={check} checked={!state.edit} onChange={() => set({ edit: undefined })} />
                    Everything
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend className="eyebrow mb-2">Stone</legend>
                <div>
                  {stones.map((s) => (
                    <label key={s.key} className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        className={check}
                        checked={state.stone.includes(s.key)}
                        onChange={(e) => set({ stone: e.target.checked ? [...state.stone, s.key] : state.stone.filter((x) => x !== s.key) })}
                      />
                      {s.label}
                      <span className="ml-auto text-xs text-muted">{products.filter((p) => (p.stone ?? "none") === s.key).length}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="eyebrow mb-2">Price</legend>
                <div>
                  {prices.map((p) => (
                    <label key={p.key} className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input type="radio" name="price" className={check} checked={state.price === p.key} onChange={() => set({ price: p.key })} />
                      {p.label}
                    </label>
                  ))}
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input type="radio" name="price" className={check} checked={!state.price} onChange={() => set({ price: undefined })} />
                    Any price
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend className="eyebrow mb-2">Availability</legend>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className={check} checked={state.instock} onChange={(e) => set({ instock: e.target.checked })} />
                  In stock only
                </label>
              </fieldset>
            </div>
            <div className="pb-safe flex gap-3 border-t border-line px-5 pt-4 sm:px-6">
              <button type="button" onClick={() => set({ edit: undefined, stone: [], price: undefined, instock: false })} className="btn btn-outline flex-1 px-3">
                Clear
              </button>
              <button type="button" onClick={() => setDrawer(false)} className="btn btn-dark flex-[2] px-3">
                Show {list.length} {list.length === 1 ? "piece" : "pieces"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

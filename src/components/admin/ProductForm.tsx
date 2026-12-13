"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveProduct } from "@/app/admin/actions";
import { DEFAULT_LOW_STOCK, type AdminProduct, type CategoryLink } from "@/lib/products";
import { productImages } from "@/lib/renders";
import { formatPrice } from "@/lib/site";
import { ImageUploader } from "./ImageUploader";
import { Card, FormStatus, hintCls, inputCls, labelCls, pct } from "./ui";
import { keepFormSubmit } from "./useKeepForm";

const presets: Record<string, { name: string; values: string[] }> = {
  rings: { name: "Size", values: ["6", "7", "8", "9"] },
  necklaces: { name: "Length", values: ['16"', '18"', '20"'] },
  bracelets: { name: "Length", values: ['6.5"', '7"', '7.5"'] },
};

export function ProductForm({ product, categories }: { product?: AdminProduct; categories: (CategoryLink & { active: boolean })[] }) {
  const [state, action, pending] = useActionState(saveProduct, undefined);
  const [uploading, setUploading] = useState(false);
  const p = product;

  const [category, setCategory] = useState<string>(p?.category ?? categories[0]?.slug ?? "");
  const [cost, setCost] = useState(p?.costPrice?.toString() ?? "");
  const [price, setPrice] = useState(p?.price?.toString() ?? "");
  const [mrp, setMrp] = useState(p?.compareAtPrice?.toString() ?? "");
  const [hasOptions, setHasOptions] = useState(!!p?.option);
  const [optionName, setOptionName] = useState(p?.option?.name ?? "");
  // Existing products may have sizes but one shared stock count; per-size stock is opt-in for them.
  const [track, setTrack] = useState(p ? !!p.variants?.length : true);
  const [rows, setRows] = useState<{ value: string; stock: string }[]>(
    p?.option ? p.option.values.map((value) => ({ value, stock: String(p.variants?.find((v) => v.value === value)?.stock ?? 0) })) : [],
  );

  const c = Number(cost) || 0;
  const s = Number(price) || 0;
  const m = Number(mrp) || 0;
  const profit = s - c;
  const totalStock = rows.reduce((n, r) => n + (Number(r.stock) || 0), 0);
  const renders = p && !p.images?.length ? productImages({ slug: p.slug }) : [];

  const enableOptions = () => {
    setHasOptions(true);
    if (!rows.length) {
      const preset = presets[category];
      setOptionName(preset?.name ?? "Size");
      setRows((preset?.values ?? [""]).map((value) => ({ value, stock: "0" })));
    }
  };

  return (
    <form onSubmit={keepFormSubmit(action)} className="max-w-4xl space-y-5 pb-24 sm:space-y-6 sm:pb-0">
      {p && <input type="hidden" name="id" value={p.id} />}

      <Card title="Photos" description="The first photo is the main one on the shop. Drag in several angles: front, side, on the body, in the box.">
        <ImageUploader
          name="images"
          onBusyChange={setUploading}
          initial={p?.images ?? (p?.image ? [p.image] : [])}
          hint={renders.length ? "No photos yet: the shop is showing the studio render for this piece. Upload photos to replace it." : "JPG, PNG or WebP. Large photos are resized to 2000px automatically."}
        />
      </Card>

      <Card title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Name<input name="name" required defaultValue={p?.name} className={inputCls} /></label>
          <label className={labelCls}>
            Category
            <select name="category" required value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {category && !categories.some((c) => c.slug === category) && <option value={category}>{category} (deleted)</option>}
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}{c.active ? "" : " (hidden)"}</option>)}
            </select>
            {!categories.length && <span className={hintCls}><Link href="/admin/categories/new" className="underline">Add a category</Link> first.</span>}
          </label>
          <label className={`${labelCls} sm:col-span-2`}>
            Short description<input name="short" required maxLength={140} defaultValue={p?.short} className={inputCls} />
            <span className={hintCls}>One line, shown on product cards and in search.</span>
          </label>
          <label className={`${labelCls} sm:col-span-2`}>Description<textarea name="description" required rows={4} defaultValue={p?.description} className={inputCls} /></label>
          <label className={`${labelCls} sm:col-span-2`}>
            Details &amp; materials (one per line)
            <textarea name="details" rows={5} defaultValue={p?.details.join("\n")} className={inputCls} placeholder={"18K gold plated over 316L stainless steel\nPendant: 14 mm"} />
          </label>
          <label className={labelCls}>
            URL slug<input name="slug" defaultValue={p?.slug} placeholder="made from the name" className={inputCls} />
            <span className={hintCls}>jorzzaura.com/products/<b>slug</b>. Leave empty to use the name; spaces become dashes.</span>
          </label>
        </div>
      </Card>

      <Card title="Pricing" description="Your cost stays private: it is never shown on the shop.">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className={labelCls}>
            Cost price (₹)
            <input name="costPrice" type="number" inputMode="decimal" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className={inputCls} placeholder="What you paid per piece" />
            <span className={hintCls}>Updated automatically when you receive stock.</span>
          </label>
          <label className={labelCls}>
            Selling price (₹)
            <input name="price" type="number" inputMode="numeric" min={1} step={1} required value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
          </label>
          <label className={labelCls}>
            MRP / compare-at (₹)
            <input name="compareAtPrice" type="number" inputMode="numeric" min={1} step={1} value={mrp} onChange={(e) => setMrp(e.target.value)} className={inputCls} placeholder="Optional" />
            <span className={hintCls}>Shown struck through, as a sale.</span>
          </label>
        </div>
        {s > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-px border border-line bg-line text-sm sm:grid-cols-4">
            {[
              ["Profit per piece", c ? formatPrice(profit) : "—", c && profit < 0 ? "text-red-700" : ""],
              ["Margin", c ? pct((profit / s) * 100) : "—", c && profit / s < 0.3 ? "text-amber-800" : ""],
              ["Markup", c ? `${(s / c).toFixed(2)}×` : "—", ""],
              ["Shown discount", m > s ? `${Math.round((1 - s / m) * 100)}% off` : "None", m && m <= s ? "text-red-700" : ""],
            ].map(([k, v, cls]) => (
              <div key={k} className="bg-cream/40 p-3">
                <dt className="text-[0.68rem] uppercase tracking-[0.1em] text-muted">{k}</dt>
                <dd className={`mt-1 font-medium ${cls}`}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      <Card
        title="Inventory"
        description={p ? "Changing stock here is logged as an adjustment. To record a purchase with its cost, use Inventory → Receive stock." : "Opening stock is logged as the first entry in this product's inventory history."}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelCls}>SKU<input name="sku" defaultValue={p?.sku} placeholder="JA-NK-001" className={inputCls} /></label>
          <label className={labelCls}>Supplier<input name="supplier" defaultValue={p?.supplier} className={inputCls} /></label>
          <label className={labelCls}>Weight (g)<input name="weightGrams" type="number" inputMode="decimal" min={0} step="any" defaultValue={p?.weightGrams} className={inputCls} /></label>
          <label className={labelCls}>
            Low-stock alert at
            <input name="lowStockAt" type="number" inputMode="numeric" min={0} defaultValue={p?.lowStockAt ?? DEFAULT_LOW_STOCK} className={inputCls} />
          </label>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" checked={hasOptions} onChange={(e) => (e.target.checked ? enableOptions() : setHasOptions(false))} className="h-4 w-4 accent-[var(--color-ink)]" />
            This piece comes in sizes or lengths
          </label>

          {hasOptions ? (
            <div className="mt-3">
              <label className={`${labelCls} max-w-xs`}>
                Option name
                <input name="optionName" value={optionName} onChange={(e) => setOptionName(e.target.value)} placeholder="Size, Length…" className={inputCls} />
              </label>
              <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="trackVariants" checked={track} onChange={(e) => setTrack(e.target.checked)} className="h-4 w-4 accent-[var(--color-ink)]" />
                Count stock separately for each {optionName ? optionName.toLowerCase() : "option"}
              </label>
              {track && p && !p.variants?.length && (
                <p className="mt-1 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Enter how many you have of each. Their total replaces the current stock of {p.stock}.
                </p>
              )}
              <table className="mt-4 w-full max-w-md text-sm">
                <thead className="text-left text-xs uppercase tracking-[0.1em] text-muted">
                  <tr><th className="pb-2 font-normal">{optionName || "Value"}</th>{track && <th className="pb-2 font-normal">In stock</th>}<th /></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td className="py-1 pr-2">
                        <input name="variantValue" value={r.value} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} className={`${inputCls} mt-0`} aria-label={`${optionName || "Option"} ${i + 1}`} />
                      </td>
                      {track && <td className="py-1 pr-2">
                        <input name="variantStock" type="number" inputMode="numeric" min={0} value={r.stock} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, stock: e.target.value } : y)))} className={`${inputCls} mt-0`} aria-label={`Stock for ${r.value || `option ${i + 1}`}`} />
                      </td>}
                      <td className="w-10 py-1">
                        <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="h-10 w-10 text-muted hover:text-red-700" aria-label={`Remove ${r.value || "row"}`}>✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="pt-2">
                      <button type="button" onClick={() => setRows((x) => [...x, { value: "", stock: "0" }])} className="min-h-10 text-xs uppercase tracking-[0.12em] underline underline-offset-4">
                        + Add {optionName ? optionName.toLowerCase() : "value"}
                      </button>
                    </td>
                    {track && <td className="pt-2 text-sm text-muted">Total {totalStock}</td>}
                    <td />
                  </tr>
                </tfoot>
              </table>
              {track ? (
                <input type="hidden" name="stock" value={totalStock} />
              ) : (
                <label className={`${labelCls} mt-4 max-w-[12rem]`}>
                  In stock (all {optionName ? `${optionName.toLowerCase()}s` : "options"})
                  <input name="stock" type="number" inputMode="numeric" min={0} required defaultValue={p?.stock ?? 0} className={inputCls} />
                </label>
              )}
            </div>
          ) : (
            <label className={`${labelCls} mt-3 max-w-[12rem]`}>
              In stock
              <input name="stock" type="number" inputMode="numeric" min={0} required defaultValue={p?.stock ?? 0} className={inputCls} />
            </label>
          )}
        </div>
      </Card>

      <Card title="On the shop">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            Stone (used for filters)
            <select name="stone" defaultValue={p?.stone ?? "none"} className={inputCls}>
              {[["none", "Plain gold"], ["pearl", "Pearl"], ["zircon", "Zircon"], ["emerald", "Emerald"], ["ruby", "Ruby"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className={labelCls}>
            Background tint
            <input name="tint" type="color" defaultValue={p?.tint ?? "#f4ede3"} className={`${inputCls} h-10 p-1`} />
            <span className={hintCls}>Behind the drawn placeholder, if a piece has no photo.</span>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="h-4 w-4 accent-[var(--color-ink)]" /> Visible in store</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="bestseller" defaultChecked={p?.bestseller} className="h-4 w-4 accent-[var(--color-ink)]" /> Bestseller</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isNew" defaultChecked={p?.isNew} className="h-4 w-4 accent-[var(--color-ink)]" /> New arrival</label>
        </div>
      </Card>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t border-line bg-ivory/95 px-4 pt-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button type="submit" disabled={pending || uploading} className="btn btn-dark flex-1 disabled:opacity-60 sm:flex-none">
          {uploading ? "Uploading photos…" : pending ? "Saving…" : p ? "Save changes" : "Create product"}
        </button>
        <Link href="/admin/products" className="btn btn-outline">Cancel</Link>
        <div className="hidden sm:block"><FormStatus state={state} /></div>
      </div>
      <div className="sm:hidden"><FormStatus state={state} /></div>
    </form>
  );
}

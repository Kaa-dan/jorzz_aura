import Link from "next/link";
import { Badge, PageTitle, Stat, tableCls, theadCls } from "@/components/admin/ui";
import { ProductArt } from "@/components/ProductArt";
import { toArtInfo, type AdminProduct } from "@/lib/products";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";
import { formatCost, formatPrice } from "@/lib/site";

export const metadata = { title: "Inventory" };

const filters = [
  { key: "all", label: "All" },
  { key: "low", label: "Low stock" },
  { key: "out", label: "Out of stock" },
  { key: "nocost", label: "Missing cost" },
] as const;

const level = (p: AdminProduct) => (p.stock <= 0 ? "out" : p.stock <= p.lowStockAt || p.variants?.some((v) => v.stock <= 0) ? "low" : "ok");

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin();
  const sp = await searchParams;
  const key = filters.find((f) => f.key === sp.filter)?.key ?? "all";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 60) : "";

  const { products } = await collections();
  const all = (await products.find().sort({ name: 1 }).toArray()).map(toAdminProduct);

  const units = all.reduce((n, p) => n + Math.max(0, p.stock), 0);
  const atCost = all.reduce((n, p) => n + Math.max(0, p.stock) * (p.costPrice ?? 0), 0);
  const atRetail = all.reduce((n, p) => n + Math.max(0, p.stock) * p.price, 0);
  const costed = all.filter((p) => p.costPrice != null);
  const retailCosted = costed.reduce((n, p) => n + Math.max(0, p.stock) * p.price, 0);
  const low = all.filter((p) => level(p) === "low").length;
  const out = all.filter((p) => level(p) === "out").length;

  const list = all.filter((p) => {
    if (key === "low" && level(p) !== "low") return false;
    if (key === "out" && level(p) !== "out") return false;
    if (key === "nocost" && p.costPrice != null) return false;
    if (q && !`${p.name} ${p.sku ?? ""} ${p.supplier ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <>
      <PageTitle
        action={
          <>
            <Link href="/admin/inventory/history" className="btn btn-outline">History</Link>
            <a href="/admin/inventory/export" download className="btn btn-outline">Export CSV</a>
          </>
        }
      >
        Inventory
      </PageTitle>

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Pieces in stock" value={units.toLocaleString("en-IN")} hint={`${all.length} products`} />
        <Stat label="Stock value at cost" value={formatPrice(atCost)} hint={costed.length < all.length ? `${all.length - costed.length} without a cost` : "What you paid"} />
        <Stat label="Stock value at retail" value={formatPrice(atRetail)} hint="At selling prices" />
        <Stat label="Potential profit" value={formatPrice(retailCosted - atCost)} hint="If all costed stock sells" tone="green" />
        <Stat label="Low stock" value={low} href="/admin/inventory?filter=low" tone={low ? "amber" : undefined} />
        <Stat label="Out of stock" value={out} href="/admin/inventory?filter=out" tone={out ? "red" : undefined} />
      </ul>

      <div className="mb-4 mt-8 flex flex-col-reverse gap-3 lg:flex-row lg:items-center">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {filters.map((f) => (
            <Link
              key={f.key}
              href={f.key === "all" ? "/admin/inventory" : `/admin/inventory?filter=${f.key}`}
              className={`shrink-0 border px-3 py-2 text-xs uppercase tracking-[0.12em] ${f.key === key ? "border-ink bg-ink text-ivory" : "border-line bg-white"}`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="lg:ml-auto">
          {key !== "all" && <input type="hidden" name="filter" value={key} />}
          <input name="q" type="search" enterKeyHint="search" defaultValue={q} placeholder="Search name, SKU, supplier" aria-label="Search inventory" className="w-full border border-line bg-white px-3 py-2 text-sm lg:w-72" />
        </form>
      </div>

      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="p-3">Product</th>
              <th className="hidden p-3 lg:table-cell">By size / length</th>
              <th className="p-3 text-right">Stock</th>
              <th className="hidden p-3 text-right md:table-cell">Cost</th>
              <th className="hidden p-3 text-right md:table-cell">Price</th>
              <th className="hidden p-3 text-right xl:table-cell">Value at cost</th>
              <th className="hidden p-3 sm:table-cell" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => {
              const l = level(p);
              return (
                <tr key={p.id} className="hover:bg-ivory">
                  <td className="p-3">
                    <Link href={`/admin/inventory/${p.id}`} className="flex items-center gap-3 hover:underline">
                      <span className="relative block h-12 w-10 shrink-0 overflow-hidden bg-cream"><ProductArt product={{ ...toArtInfo(p), images: p.images }} sizes="40px" /></span>
                      <span className="min-w-0">
                        <span className="font-medium">{p.name}</span>
                        <span className="block text-xs text-muted">{[p.sku, p.supplier].filter(Boolean).join(" · ") || "No SKU"}</span>
                        {p.variants && (
                          <span className="block text-xs text-muted lg:hidden">{p.variants.map((v) => `${v.value}: ${v.stock}`).join(" · ")}</span>
                        )}
                      </span>
                    </Link>
                  </td>
                  <td className="hidden p-3 lg:table-cell">
                    {p.variants ? (
                      <span className="flex flex-wrap gap-1">
                        {p.variants.map((v) => (
                          <span key={v.value} className={`border px-1.5 py-0.5 text-xs ${v.stock <= 0 ? "border-red-200 bg-red-50 text-red-800" : "border-line"}`}>
                            {v.value} · {v.stock}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3 text-right">
                    <span className={`font-medium ${l === "out" ? "text-red-700" : l === "low" ? "text-amber-800" : ""}`}>{p.stock}</span>
                    <span className="mt-1 block sm:hidden">{l === "out" ? <Badge tone="red">Out</Badge> : l === "low" ? <Badge tone="amber">Low</Badge> : null}</span>
                  </td>
                  <td className="hidden whitespace-nowrap p-3 text-right text-muted md:table-cell">{p.costPrice != null ? formatCost(p.costPrice) : "—"}</td>
                  <td className="hidden whitespace-nowrap p-3 text-right md:table-cell">{formatPrice(p.price)}</td>
                  <td className="hidden whitespace-nowrap p-3 text-right xl:table-cell">{p.costPrice != null ? formatPrice(Math.max(0, p.stock) * p.costPrice) : "—"}</td>
                  <td className="hidden p-3 text-right sm:table-cell">
                    {l === "out" ? <Badge tone="red">Out</Badge> : l === "low" ? <Badge tone="amber">Low</Badge> : <Badge tone="green">OK</Badge>}
                  </td>
                </tr>
              );
            })}
            {list.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">Nothing matches.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

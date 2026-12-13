import Link from "next/link";
import { Badge, PageTitle, pct, tableCls, theadCls } from "@/components/admin/ui";
import { ProductArt } from "@/components/ProductArt";
import { toArtInfo } from "@/lib/products";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";
import { formatCost, formatPrice } from "@/lib/site";

export const metadata = { title: "Products" };

export default async function ProductsPage() {
  await requireAdmin();
  const { products, categories } = await collections();
  const names = new Map((await categories.find().toArray()).map((c) => [c.slug, c.name]));
  const list = (await products.find().sort({ createdAt: -1 }).toArray()).map(toAdminProduct);

  return (
    <>
      <PageTitle action={<Link href="/admin/products/new" className="btn btn-dark">Add product</Link>}>Products</PageTitle>
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="p-3">Product</th>
              <th className="hidden p-3 lg:table-cell">Category</th>
              <th className="hidden p-3 md:table-cell">Cost</th>
              <th className="p-3">Price</th>
              <th className="hidden p-3 md:table-cell">Margin</th>
              <th className="p-3">Stock</th>
              <th className="hidden p-3 sm:table-cell">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => {
              const margin = p.costPrice != null ? ((p.price - p.costPrice) / p.price) * 100 : null;
              return (
                <tr key={p.id} className="hover:bg-ivory">
                  <td className="p-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-medium hover:underline">
                      <span className="relative block h-12 w-10 shrink-0 overflow-hidden bg-cream"><ProductArt product={{ ...toArtInfo(p), images: p.images }} sizes="40px" /></span>
                      <span className="min-w-0">
                        {p.name}
                        <span className="block text-xs font-normal text-muted">
                          {p.sku ?? names.get(p.category) ?? p.category}
                          {!p.active && <span className="sm:hidden"> · Hidden</span>}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden p-3 lg:table-cell">{names.get(p.category) ?? p.category}</td>
                  <td className="hidden whitespace-nowrap p-3 text-muted md:table-cell">{p.costPrice != null ? formatCost(p.costPrice) : "—"}</td>
                  <td className="whitespace-nowrap p-3">
                    {formatPrice(p.price)}
                    {p.compareAtPrice && <s className="ml-2 hidden text-muted sm:inline">{formatPrice(p.compareAtPrice)}</s>}
                  </td>
                  <td className={`hidden p-3 md:table-cell ${margin != null && margin < 30 ? "text-amber-800" : ""}`}>{margin != null ? pct(margin) : <span className="text-muted">Add cost</span>}</td>
                  <td className="p-3">
                    <Link href={`/admin/inventory/${p.id}`} className={`hover:underline ${p.stock === 0 ? "text-red-700" : p.stock <= p.lowStockAt ? "text-amber-800" : ""}`}>{p.stock}</Link>
                  </td>
                  <td className="hidden p-3 sm:table-cell">{p.active ? <Badge tone="green">Live</Badge> : <Badge>Hidden</Badge>}</td>
                </tr>
              );
            })}
            {list.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">No products yet. Run <code>npm run db:seed</code> or add one.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

import { ObjectId } from "mongodb";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MovesTable } from "@/components/admin/MovesTable";
import { AdjustStockForm, ReceiveStockForm } from "@/components/admin/StockForms";
import { Card, PageTitle, pct, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";
import { daysAgo } from "@/lib/server/time";
import { formatCost, formatPrice } from "@/lib/site";

export const metadata = { title: "Stock" };

export default async function ProductStockPage({ params }: PageProps<"/admin/inventory/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { products, stockMoves, orders } = await collections();
  const _id = new ObjectId(id);
  const doc = await products.findOne({ _id });
  if (!doc) notFound();
  const p = toAdminProduct(doc);
  const since = daysAgo(30);
  const [moves, sold] = await Promise.all([
    stockMoves.find({ productId: _id }).sort({ createdAt: -1 }).limit(100).toArray(),
    orders
      .aggregate<{ qty: number }>([
        { $match: { createdAt: { $gte: since }, status: { $in: ["paid", "confirmed", "shipped", "delivered"] } } },
        { $unwind: "$items" },
        { $match: { "items.slug": p.slug } },
        { $group: { _id: null, qty: { $sum: "$items.qty" } } },
      ])
      .toArray(),
  ]);
  const sold30 = sold[0]?.qty ?? 0;
  const daysLeft = sold30 > 0 ? Math.floor(p.stock / (sold30 / 30)) : null;
  const variants = p.variants ?? [];

  return (
    <>
      <PageTitle
        back={{ href: "/admin/inventory", label: "Inventory" }}
        action={<Link href={`/admin/products/${id}`} className="btn btn-outline">Edit product</Link>}
      >
        {p.name}
      </PageTitle>

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="In stock" value={p.stock} hint={p.stock <= p.lowStockAt ? `Alert at ${p.lowStockAt}` : undefined} tone={p.stock <= 0 ? "red" : p.stock <= p.lowStockAt ? "amber" : undefined} />
        <Stat label="Average cost" value={p.costPrice != null ? formatCost(p.costPrice) : "—"} hint={`Sells at ${formatPrice(p.price)}`} />
        <Stat label="Margin" value={p.costPrice != null ? pct(((p.price - p.costPrice) / p.price) * 100) : "—"} hint={p.costPrice != null ? `${formatCost(p.price - p.costPrice)} per piece` : "Add a cost"} />
        <Stat label="Sold, last 30 days" value={sold30} hint={daysLeft != null ? `About ${daysLeft} days of stock left` : undefined} />
      </ul>

      {variants.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {variants.map((v) => (
            <span key={v.value} className={`border px-3 py-2 text-sm ${v.stock <= 0 ? "border-red-200 bg-red-50 text-red-800" : "border-line bg-white"}`}>
              {p.option?.name} {v.value}: <b className="font-medium">{v.stock}</b>
            </span>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Card title="Receive stock" description="New pieces from a supplier. Records what you paid.">
          <ReceiveStockForm id={id} optionName={p.option?.name} variants={variants} supplier={p.supplier} costPrice={p.costPrice} />
        </Card>
        <Card title="Adjust stock" description="After a count, or for damaged, lost or returned pieces.">
          <AdjustStockForm id={id} optionName={p.option?.name} variants={variants} />
        </Card>
      </div>

      <h2 className="mb-4 mt-10 font-serif text-2xl">History</h2>
      <MovesTable moves={moves} />
    </>
  );
}

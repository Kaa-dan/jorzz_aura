import Link from "next/link";
import { Card, formatDate, PageTitle, pct, Stat, StatusBadge } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";
import { daysAgo } from "@/lib/server/time";
import { formatPrice } from "@/lib/site";

export const metadata = { title: "Dashboard" };

const COUNTED = ["paid", "confirmed", "shipped", "delivered"] as const;

type Totals = { revenue: number; count: number; discount: number; itemsRevenue: number; cost: number; costedRevenue: number };

export default async function Dashboard() {
  await requireAdmin();
  const { orders, products } = await collections();
  const since30 = daysAgo(30);

  // Profit uses each piece's cost as it was when the order was placed.
  const totals = (match: object) =>
    orders
      .aggregate<Totals>([
        { $match: { status: { $in: [...COUNTED] }, ...match } },
        {
          $project: {
            total: 1,
            discount: { $ifNull: ["$discount", 0] },
            itemsRevenue: { $sum: { $map: { input: "$items", as: "i", in: { $multiply: ["$$i.price", "$$i.qty"] } } } },
            cost: { $sum: { $map: { input: "$items", as: "i", in: { $multiply: [{ $ifNull: ["$$i.cost", 0] }, "$$i.qty"] } } } },
            costedRevenue: {
              $sum: { $map: { input: "$items", as: "i", in: { $cond: [{ $ifNull: ["$$i.cost", false] }, { $multiply: ["$$i.price", "$$i.qty"] }, 0] } } },
            },
          },
        },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$total" },
            count: { $sum: 1 },
            discount: { $sum: "$discount" },
            itemsRevenue: { $sum: "$itemsRevenue" },
            cost: { $sum: "$cost" },
            costedRevenue: { $sum: "$costedRevenue" },
          },
        },
      ])
      .toArray()
      .then((r) => r[0] ?? { revenue: 0, count: 0, discount: 0, itemsRevenue: 0, cost: 0, costedRevenue: 0 });

  const [all, month, store, awaiting, toShip, productDocs, recent, top] = await Promise.all([
    totals({}),
    totals({ createdAt: { $gte: since30 } }),
    totals({ createdAt: { $gte: since30 }, channel: "store" }),
    orders.countDocuments({ status: "pending_payment", paymentMethod: "manual" }),
    orders.countDocuments({ status: { $in: ["paid", "confirmed"] } }),
    products.find({ active: { $ne: false } }).toArray(),
    orders.find().sort({ createdAt: -1 }).limit(8).toArray(),
    orders
      .aggregate<{ _id: string; name: string; qty: number; revenue: number }>([
        { $match: { status: { $in: [...COUNTED] }, createdAt: { $gte: since30 } } },
        { $unwind: "$items" },
        { $group: { _id: "$items.slug", name: { $first: "$items.name" }, qty: { $sum: "$items.qty" }, revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } } } },
        { $sort: { qty: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
  ]);

  const catalog = productDocs.map(toAdminProduct);
  const low = catalog.filter((p) => p.stock <= p.lowStockAt).sort((a, b) => a.stock - b.stock);
  const stockAtCost = catalog.reduce((n, p) => n + Math.max(0, p.stock) * (p.costPrice ?? 0), 0);
  // Discounts come off the product revenue that had a known cost, in proportion.
  const profit = (t: Totals) => t.costedRevenue - t.cost - (t.itemsRevenue ? t.discount * (t.costedRevenue / t.itemsRevenue) : 0);
  const marginOf = (t: Totals) => (t.costedRevenue ? (profit(t) / t.costedRevenue) * 100 : null);
  const uncosted = all.itemsRevenue - all.costedRevenue;

  return (
    <>
      <PageTitle action={<Link href="/admin/orders/new" className="btn btn-dark">New order</Link>}>Dashboard</PageTitle>
      {awaiting > 0 && (
        <Link href="/admin/orders?status=pending_payment" className="mb-6 flex items-center justify-between gap-4 bg-amber-100 px-4 py-3 text-sm text-amber-900 hover:bg-amber-200 sm:px-5">
          <span>{awaiting === 1 ? "1 order is" : `${awaiting} orders are`} awaiting payment. Contact the customer to collect it.</span>
          <span aria-hidden>→</span>
        </Link>
      )}
      <h2 className="mb-3 text-xs uppercase tracking-[0.14em] text-muted">Last 30 days</h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Revenue" value={formatPrice(month.revenue)} hint={store.count ? `Store ${formatPrice(store.revenue)} · Online ${formatPrice(month.revenue - store.revenue)}` : `${month.count} orders`} />
        <Stat label="Gross profit" value={formatPrice(profit(month))} hint={marginOf(month) != null ? `${pct(marginOf(month)!)} margin` : "Add costs to see profit"} tone="green" />
        <Stat label="Average order" value={formatPrice(month.count ? month.revenue / month.count : 0)} />
        <Stat label="Discounts given" value={formatPrice(month.discount)} href="/admin/offers" />
      </ul>
      <h2 className="mb-3 mt-8 text-xs uppercase tracking-[0.14em] text-muted">Now</h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Ready to ship" value={toShip} href="/admin/orders?status=to_ship" tone={toShip ? "amber" : undefined} />
        <Stat label="Low or out of stock" value={low.length} href="/admin/inventory?filter=low" tone={low.length ? "red" : undefined} />
        <Stat label="Stock value at cost" value={formatPrice(stockAtCost)} href="/admin/inventory" />
        <Stat label="All-time revenue" value={formatPrice(all.revenue)} hint={`${formatPrice(profit(all))} profit`} />
      </ul>
      {uncosted > 0 && (
        <p className="mt-3 text-xs text-muted">
          {formatPrice(uncosted)} of sales were of pieces with no cost price recorded, so they aren&apos;t in the profit figures. Add cost prices under Products.
        </p>
      )}

      <div className="mt-10 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card title="Recent orders" action={<Link href="/admin/orders" className="text-xs uppercase tracking-[0.12em] underline underline-offset-4">All orders</Link>}>
          <div className="-mx-4 overflow-x-auto sm:-mx-6">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line border-y border-line">
                {recent.map((o) => (
                  <tr key={o.publicId}>
                    <td className="py-3 pl-4 pr-3 sm:pl-6"><Link href={`/admin/orders/${o._id.toHexString()}`} className="font-medium underline-offset-4 hover:underline">{o.number}</Link></td>
                    <td className="p-3">{o.customer.name}<span className="block text-xs text-muted sm:hidden">{formatDate(o.createdAt)}</span></td>
                    <td className="hidden p-3 text-muted sm:table-cell">{formatDate(o.createdAt)}</td>
                    <td className="p-3"><StatusBadge status={o.status} /></td>
                    <td className="whitespace-nowrap py-3 pl-3 pr-4 text-right sm:pr-6">{formatPrice(o.total)}</td>
                  </tr>
                ))}
                {recent.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">No orders yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Top sellers" description="Last 30 days">
            <ol className="divide-y divide-line text-sm">
              {top.map((t, i) => (
                <li key={t._id} className="flex items-baseline gap-3 py-2.5">
                  <span className="w-4 text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-muted">{t.qty} sold</span>
                </li>
              ))}
              {top.length === 0 && <li className="py-4 text-center text-muted">No sales yet.</li>}
            </ol>
          </Card>
          <Card title="Restock soon" action={<Link href="/admin/inventory?filter=low" className="text-xs uppercase tracking-[0.12em] underline underline-offset-4">Inventory</Link>}>
            <ul className="divide-y divide-line text-sm">
              {low.slice(0, 8).map((p) => (
                <li key={p.slug} className="flex justify-between gap-4 py-2.5">
                  <Link href={`/admin/inventory/${p.id}`} className="min-w-0 truncate hover:underline">{p.name}</Link>
                  <span className={p.stock <= 0 ? "text-red-700" : "text-amber-800"}>{p.stock}</span>
                </li>
              ))}
              {low.length === 0 && <li className="py-4 text-center text-muted">All stocked up.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

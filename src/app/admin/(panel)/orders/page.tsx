import Link from "next/link";
import type { Filter } from "mongodb";
import { channelLabel, formatDate, PageTitle, paymentLabel, StatusBadge } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections, type OrderDoc } from "@/lib/server/db";
import { formatPrice } from "@/lib/site";

export const metadata = { title: "Orders" };

const filters: { key: string; label: string; query: Filter<OrderDoc> }[] = [
  { key: "all", label: "All", query: {} },
  { key: "pending_payment", label: "Awaiting payment", query: { status: "pending_payment" } },
  { key: "to_ship", label: "To ship", query: { status: { $in: ["paid", "confirmed"] } } },
  { key: "shipped", label: "Shipped", query: { status: "shipped" } },
  { key: "delivered", label: "Delivered", query: { status: "delivered" } },
  { key: "store", label: "Store sales", query: { channel: "store" } },
  { key: "cancelled", label: "Cancelled", query: { status: "cancelled" } },
];

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const key = typeof sp.status === "string" ? sp.status : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filter = filters.find((f) => f.key === key) ?? filters[0];

  const query: Filter<OrderDoc> = { ...filter.query };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [{ number: rx }, { "customer.name": rx }, { "customer.phone": rx }, { "customer.email": rx }];
  }

  const { orders } = await collections();
  const list = await orders.find(query).sort({ createdAt: -1 }).limit(200).toArray();

  return (
    <>
      <PageTitle action={<Link href="/admin/orders/new" className="btn btn-dark">New order</Link>}>Orders</PageTitle>
      <div className="mb-6 flex flex-col-reverse gap-3 lg:flex-row lg:items-center">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "/admin/orders" : `/admin/orders?status=${f.key}`}
            className={`shrink-0 border px-3 py-2 text-xs uppercase tracking-[0.12em] ${f.key === filter.key ? "border-ink bg-ink text-ivory" : "border-line bg-white"}`}
          >
            {f.label}
          </Link>
        ))}
        </div>
        <form className="lg:ml-auto">
          {filter.key !== "all" && <input type="hidden" name="status" value={filter.key} />}
          <input name="q" type="search" enterKeyHint="search" defaultValue={q} placeholder="Search no., name, phone, email" aria-label="Search orders" className="w-full border border-line bg-white px-3 py-2 text-sm lg:w-72" />
        </form>
      </div>
      <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full border-y border-line bg-white text-sm sm:border">
        <thead className="bg-cream text-left text-xs uppercase tracking-[0.1em] text-muted">
          <tr><th className="p-3">Order</th><th className="hidden p-3 md:table-cell">Date</th><th className="p-3">Customer</th><th className="hidden p-3 lg:table-cell">Payment</th><th className="hidden p-3 sm:table-cell">Status</th><th className="p-3 text-right">Total</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {list.map((o) => (
            <tr key={o.publicId} className="hover:bg-ivory">
              <td className="p-3 align-top">
                <Link href={`/admin/orders/${o._id.toHexString()}`} className="font-medium hover:underline">{o.number}</Link>
                <span className="block text-xs text-muted md:hidden">{formatDate(o.createdAt)}</span>
              </td>
              <td className="hidden p-3 text-muted md:table-cell">{formatDate(o.createdAt)}</td>
              <td className="p-3">{o.customer.name}<span className="block text-xs text-muted">{o.customer.phone}</span></td>
              <td className="hidden p-3 text-xs uppercase lg:table-cell">{paymentLabel[o.paymentMethod]}<span className="block normal-case text-muted">{channelLabel(o.channel)}</span></td>
              <td className="hidden p-3 sm:table-cell"><StatusBadge status={o.status} />{o.stockIssue && <span className="ml-2 text-xs text-red-700">stock issue</span>}</td>
              <td className="whitespace-nowrap p-3 text-right align-top">
                {formatPrice(o.total)}
                <span className="mt-1 block sm:hidden"><StatusBadge status={o.status} /></span>
              </td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">No orders found.</td></tr>}
        </tbody>
      </table>
      </div>
    </>
  );
}

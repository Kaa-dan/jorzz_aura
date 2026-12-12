import Link from "next/link";
import { toggleCoupon } from "@/app/admin/actions";
import { Badge, formatDate, PageTitle, Stat, tableCls, theadCls, type Tone } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { couponStatus, describeCoupon, type CouponStatus } from "@/lib/server/coupons";
import { collections } from "@/lib/server/db";
import { formatPrice } from "@/lib/site";

export const metadata = { title: "Offers" };

const statusBadge: Record<CouponStatus, [string, Tone]> = {
  active: ["Active", "green"],
  scheduled: ["Scheduled", "sky"],
  expired: ["Expired", "grey"],
  used_up: ["Used up", "grey"],
  off: ["Off", "grey"],
};

export default async function OffersPage() {
  await requireAdmin();
  const { coupons, orders } = await collections();
  const [list, impact] = await Promise.all([
    coupons.find().sort({ active: -1, updatedAt: -1 }).toArray(),
    orders
      .aggregate<{ _id: string; orders: number; discount: number; revenue: number }>([
        { $match: { "coupon.code": { $exists: true }, status: { $in: ["paid", "confirmed", "shipped", "delivered"] } } },
        { $group: { _id: "$coupon.code", orders: { $sum: 1 }, discount: { $sum: { $ifNull: ["$discount", 0] } }, revenue: { $sum: "$total" } } },
      ])
      .toArray(),
  ]);
  const byCode = new Map(impact.map((i) => [i._id, i]));
  const live = list.filter((c) => couponStatus(c) === "active").length;
  const totalDiscount = impact.reduce((n, i) => n + i.discount, 0);
  const totalRevenue = impact.reduce((n, i) => n + i.revenue, 0);

  return (
    <>
      <PageTitle action={<Link href="/admin/offers/new" className="btn btn-dark">New offer</Link>}>Offers</PageTitle>
      <ul className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Live codes" value={live} />
        <Stat label="Orders with a code" value={impact.reduce((n, i) => n + i.orders, 0)} />
        <Stat label="Discount given" value={formatPrice(totalDiscount)} />
        <Stat label="Revenue from codes" value={formatPrice(totalRevenue)} />
      </ul>

      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className={tableCls}>
          <thead className={theadCls}>
            <tr>
              <th className="p-3">Code</th>
              <th className="hidden p-3 md:table-cell">Offer</th>
              <th className="hidden p-3 lg:table-cell">Dates</th>
              <th className="p-3">Used</th>
              <th className="p-3">Status</th>
              <th className="hidden p-3 sm:table-cell" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((c) => {
              const s = couponStatus(c);
              const [label, tone] = statusBadge[s];
              const stats = byCode.get(c.code);
              return (
                <tr key={c._id.toHexString()} className="hover:bg-ivory">
                  <td className="p-3 align-top">
                    <Link href={`/admin/offers/${c._id.toHexString()}`} className="font-mono font-medium hover:underline">{c.code}</Link>
                    {c.featured && <span className="ml-2"><Badge tone="amber">Featured</Badge></span>}
                    <span className="mt-1 block text-xs text-muted md:hidden">{c.description || describeCoupon(c)}</span>
                  </td>
                  <td className="hidden p-3 align-top md:table-cell">
                    {c.description || describeCoupon(c)}
                    {c.description && <span className="block text-xs text-muted">{describeCoupon(c)}</span>}
                  </td>
                  <td className="hidden p-3 align-top text-xs text-muted lg:table-cell">
                    {c.startsAt ? `From ${formatDate(c.startsAt)}` : "Any time"}
                    {c.endsAt && <span className="block">Until {formatDate(c.endsAt)}</span>}
                  </td>
                  <td className="whitespace-nowrap p-3 align-top">
                    {c.used}
                    {c.usageLimit ? <span className="text-muted"> / {c.usageLimit}</span> : null}
                    {stats && <span className="block text-xs text-muted">{formatPrice(stats.discount)} off</span>}
                  </td>
                  <td className="p-3 align-top"><Badge tone={tone}>{label}</Badge></td>
                  <td className="hidden p-3 text-right align-top sm:table-cell">
                    <form action={toggleCoupon}>
                      <input type="hidden" name="id" value={c._id.toHexString()} />
                      <button type="submit" className="text-xs uppercase tracking-[0.1em] text-muted underline-offset-4 hover:text-ink hover:underline">
                        {c.active ? "Turn off" : "Turn on"}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {list.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-muted">No offers yet. Create a code like WELCOME10 for first orders, or FREESHIP for free delivery.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

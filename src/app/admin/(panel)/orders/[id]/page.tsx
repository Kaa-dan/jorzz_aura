import { ObjectId } from "mongodb";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderUpdateForm } from "@/components/admin/OrderUpdateForm";
import { Badge, channelLabel, formatDate, PageTitle, paymentLabel, StatusBadge } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections } from "@/lib/server/db";
import { formatPrice, site, whatsappLink } from "@/lib/site";

export const metadata = { title: "Order" };

export default async function OrderDetailPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { orders } = await collections();
  const o = await orders.findOne({ _id: new ObjectId(id) });
  if (!o) notFound();

  const awaiting = o.paymentMethod === "manual" && o.status === "pending_payment";
  const message = o.channel === "store"
    ? [`Thank you for shopping at ${site.name}!`, `Bill ${o.number}`, ...o.items.map((i) => `• ${i.name}${i.optionValue ? ` (${i.optionName}: ${i.optionValue})` : ""} × ${i.qty}: ${formatPrice(i.price * i.qty)}`), ...(o.discount ? [`Discount: −${formatPrice(o.discount)}`] : []), `Total: ${formatPrice(o.total)}`].join("\n")
    : `Hi ${o.customer.name.split(" ")[0]}, this is ${site.name} about your order ${o.number}.${awaiting ? ` The total is ${formatPrice(o.total)}. Please pay by Google Pay to confirm your order.` : ""}`;

  return (
    <>
      <Link href="/admin/orders" className="text-xs uppercase tracking-[0.12em] text-muted hover:text-ink">← Orders</Link>
      <PageTitle action={<>{o.channel && <Badge tone="ink">{channelLabel(o.channel)}</Badge>}<StatusBadge status={o.status} /></>}>Order {o.number}</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
        <div className="space-y-6">
          <section className="border border-line bg-white p-5 sm:p-6">
            <h2 className="font-serif text-2xl">Items</h2>
            <table className="mt-4 w-full text-sm">
              <tbody className="divide-y divide-line">
                {o.items.map((i) => (
                  <tr key={`${i.slug}-${i.optionValue}`}>
                    <td className="py-2 pr-3">{i.name}{i.optionValue && <span className="text-muted"> · {i.optionName}: {i.optionValue}</span>}<span className="block text-xs text-muted sm:hidden">{formatPrice(i.price)} × {i.qty}</span></td>
                    <td className="hidden whitespace-nowrap py-2 pr-3 text-muted sm:table-cell">{formatPrice(i.price)} × {i.qty}</td>
                    <td className="whitespace-nowrap py-2 text-right align-top">{formatPrice(i.price * i.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
              {!!o.discount && (
                <div className="flex justify-between text-green-800">
                  <dt>Discount{o.coupon && <> · <Link href="/admin/offers" className="font-mono underline-offset-4 hover:underline">{o.coupon.code}</Link></>}</dt>
                  <dd>−{formatPrice(o.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between"><dt>Shipping</dt><dd>{formatPrice(o.shipping)}</dd></div>
              {o.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPrice(o.codFee)}</dd></div>}
              <div className="flex justify-between font-medium"><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div>
              {o.items.every((i) => i.cost != null) && (
                <div className="flex justify-between pt-2 text-muted">
                  <dt>Your cost · profit</dt>
                  <dd>
                    {formatPrice(o.items.reduce((n, i) => n + i.cost! * i.qty, 0))} ·{" "}
                    <span className="text-green-800">{formatPrice(o.subtotal - (o.discount ?? 0) - o.items.reduce((n, i) => n + i.cost! * i.qty, 0))}</span>
                  </dd>
                </div>
              )}
            </dl>
          </section>
          <section className="grid gap-6 sm:grid-cols-2">
            <div className="break-words border border-line bg-white p-5 text-sm leading-relaxed sm:p-6">
              <h2 className="mb-3 font-serif text-2xl">Customer</h2>
              {o.customer.name}<br />
              {o.customer.phone && <><a href={`tel:+91${o.customer.phone}`} className="underline">{o.customer.phone}</a><br /></>}
              {o.customer.email && <a href={`mailto:${o.customer.email}`} className="underline">{o.customer.email}</a>}
              {o.customer.phone && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={`tel:+91${o.customer.phone}`} className="btn btn-outline px-4">Call</a>
                  <a href={whatsappLink(message, `91${o.customer.phone}`)} target="_blank" rel="noopener noreferrer" className="btn btn-outline px-4">WhatsApp</a>
                </div>
              )}
            </div>
            <div className="border border-line bg-white p-5 text-sm leading-relaxed sm:p-6">
              <h2 className="mb-3 font-serif text-2xl">{o.address ? "Ship to" : "Sold in store"}</h2>
              {o.address ? (
                <>
                  {o.address.line1}<br />
                  {o.address.line2 && <>{o.address.line2}<br /></>}
                  {o.address.city}, {o.address.state} {o.address.pincode}
                </>
              ) : (
                <p className="text-muted">Handed over to the customer. Nothing to ship.</p>
              )}
            </div>
          </section>
          <section className="border border-line bg-white p-5 text-sm sm:p-6">
            <h2 className="mb-3 font-serif text-2xl">Payment</h2>
            <p>{paymentLabel[o.paymentMethod]}</p>
            {awaiting && <p className="mt-2 bg-amber-50 px-3 py-2 text-amber-900">Awaiting {formatPrice(o.total)}. Once you receive it, set the status to “paid”. The items are already reserved; cancel the order to put them back in stock.</p>}
            {o.razorpay && (
              <p className="mt-1 break-all font-mono text-xs text-muted">
                order {o.razorpay.orderId}{o.razorpay.paymentId && <> · payment {o.razorpay.paymentId}</>}
              </p>
            )}
            <p className="mt-1 text-muted">Placed {formatDate(o.createdAt)} · updated {formatDate(o.updatedAt)}</p>
            {o.createdBy && <p className="mt-1 text-muted">Recorded by {o.createdBy}</p>}
            {o.note && <p className="mt-2">Note: {o.note}</p>}
            {o.stockIssue && <p className="mt-2 text-red-700">Some items were out of stock when this order was confirmed. Check inventory.</p>}
          </section>
        </div>
        <aside className="order-first h-fit border border-line bg-white p-5 sm:p-6 lg:sticky lg:top-8 lg:order-none">
          <OrderUpdateForm
            id={o._id.toHexString()}
            status={o.status}
            carrier={o.tracking?.carrier}
            trackingNumber={o.tracking?.number}
          />
        </aside>
      </div>
    </>
  );
}

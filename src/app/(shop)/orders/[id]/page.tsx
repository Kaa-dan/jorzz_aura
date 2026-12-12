import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getOrderByPublicId } from "@/lib/server/orders";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

const statusText: Record<string, string> = {
  pending_payment: "Waiting for payment confirmation",
  paid: "Paid. We're getting it ready",
  confirmed: "Confirmed (cash on delivery)",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

async function OrderDetails({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // always render per request; order pages must never be cached
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await getOrderByPublicId(id);
  if (!order) notFound();

  return (
    <>
      <p className="eyebrow">Order {order.number}</p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Thank you, {order.customer.name.split(" ")[0]}</h1>
      <p className="mt-4 break-words text-muted">
        Status: <strong className="text-ink">{statusText[order.status]}</strong>. A confirmation will be sent
        to {order.customer.email}.
      </p>
      {order.tracking?.number && (
        <p className="mt-2 text-sm">
          Tracking: {order.tracking.carrier} {order.tracking.number}
        </p>
      )}

      <div className="mt-8 grid gap-5 sm:mt-10 md:grid-cols-2 md:gap-8">
        <section className="bg-cream p-5 sm:p-6">
          <h2 className="font-serif text-2xl">Items</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {order.items.map((i) => (
              <li key={`${i.slug}-${i.optionValue}`} className="flex justify-between gap-4">
                <span>
                  {i.name} × {i.qty}
                  {i.optionValue && <span className="block text-xs text-muted">{i.optionName}: {i.optionValue}</span>}
                </span>
                <span>{formatPrice(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
            {!!order.discount && (
              <div className="flex justify-between text-gold-dark"><dt>Discount{order.coupon ? ` (${order.coupon.code})` : ""}</dt><dd>−{formatPrice(order.discount)}</dd></div>
            )}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
            {order.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPrice(order.codFee)}</dd></div>}
            <div className="flex justify-between font-medium"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
          </dl>
        </section>
        <section className="border border-line p-5 text-sm leading-relaxed sm:p-6">
          <h2 className="font-serif text-2xl">Delivering to</h2>
          <p className="mt-4">
            {order.customer.name}<br />
            {order.address.line1}<br />
            {order.address.line2 && <>{order.address.line2}<br /></>}
            {order.address.city}, {order.address.state} {order.address.pincode}<br />
            {order.customer.phone}
          </p>
        </section>
      </div>
      <Link href="/shop" className="btn btn-outline mt-8 max-sm:w-full sm:mt-10">Continue shopping</Link>
    </>
  );
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-10 pt-8 sm:px-6 sm:pt-14">
      <Suspense fallback={<p className="text-muted">Loading your order…</p>}>
        <OrderDetails params={params} />
      </Suspense>
    </div>
  );
}

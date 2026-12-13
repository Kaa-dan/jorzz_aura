"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkCoupon, confirmPayment, placeOrder, type CheckoutInput, type CouponCheck } from "@/app/(shop)/checkout/actions";
import { clearCart, useCart } from "@/lib/cart-store";
import { formatPrice, site } from "@/lib/site";
import { Icon } from "./Icon";
import { ProductArt } from "./ProductArt";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(event: string, cb: (e: { error?: { description?: string } }) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpay() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay. Check your connection."));
    document.body.appendChild(s);
  });
}

const input = "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-gold-dark";

export function CheckoutForm({ onlineEnabled, codEnabled, manualEnabled }: { onlineEnabled: boolean; codEnabled: boolean; manualEnabled: boolean }) {
  const { lines, subtotal } = useCart();
  const router = useRouter();
  const [method, setMethod] = useState<"razorpay" | "cod" | "manual">(onlineEnabled ? "razorpay" : codEnabled ? "cod" : "manual");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<(Extract<CouponCheck, { ok: true }> & { forCart: string }) | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const cartKey = lines.map((l) => `${l.key}:${l.qty}`).join("|");
  const applyCoupon = async (raw: string) => {
    setCouponError(null);
    setChecking(true);
    const res = await checkCoupon({ code: raw, items: lines.map((l) => ({ slug: l.slug, optionValue: l.optionValue, qty: l.qty })) }).catch(() => ({
      ok: false as const,
      error: "Couldn't check that code. Please try again.",
    }));
    setChecking(false);
    if (res.ok) {
      setCoupon({ ...res, forCart: cartKey });
      setCode("");
    } else {
      setCoupon(null);
      setCouponError(res.error);
    }
  };

  if (lines.length === 0) {
    return (
      <div className="border border-line px-6 py-12 text-center sm:p-12">
        <p className="font-serif text-2xl">Your bag is empty</p>
        <Link href="/shop" className="btn btn-dark mt-6">Start shopping</Link>
      </div>
    );
  }

  // If the bag changed after the code was checked, its discount may be different now.
  const stale = !!coupon && coupon.forCart !== cartKey;
  const discount = coupon && !stale ? coupon.discount : 0;
  const shipping = (coupon && !stale && coupon.freeShipping) || subtotal >= site.freeShippingThreshold ? 0 : site.shippingFee;
  const codFee = method === "cod" ? site.codFee : 0;
  const total = subtotal - discount + shipping + codFee;

  const items = (
    <ul className="space-y-4">
      {lines.map((l) => (
        <li key={l.key} className="flex items-center gap-3 text-sm">
          <div className="relative h-16 w-14 shrink-0 overflow-hidden">
            <ProductArt product={l.art} sizes="56px" />
          </div>
          <div className="min-w-0 flex-1">
            <p>{l.name} × {l.qty}</p>
            {l.optionValue && <p className="text-xs text-muted">{l.optionName}: {l.optionValue}</p>}
          </div>
          <p className="shrink-0">{formatPrice(l.price * l.qty)}</p>
        </li>
      ))}
    </ul>
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    const payload: CheckoutInput = {
      items: lines.map((l) => ({ slug: l.slug, optionValue: l.optionValue, qty: l.qty })),
      customer: { name: get("name"), email: get("email"), phone: get("phone") },
      address: {
        line1: get("line1"),
        line2: get("line2"),
        city: get("city"),
        state: get("state"),
        pincode: get("pincode"),
      },
      method,
      couponCode: coupon?.code,
    };

    try {
      const res = await placeOrder(payload);
      if (!res.ok) {
        setError(res.error);
        setBusy(false);
        return;
      }
      if (res.method !== "razorpay") {
        clearCart();
        router.push(`/orders/${res.publicId}`);
        return;
      }

      await loadRazorpay();
      const rzp = new window.Razorpay!({
        key: res.keyId,
        amount: res.amount,
        currency: "INR",
        name: site.name,
        order_id: res.razorpayOrderId,
        prefill: { name: payload.customer.name, email: payload.customer.email, contact: payload.customer.phone },
        theme: { color: "#2a2320" },
        handler: async (r: RazorpayResponse) => {
          const v = await confirmPayment({ publicId: res.publicId, ...r });
          clearCart();
          // Even if this check fails (e.g. network), the webhook will still mark the order paid.
          if (!v.ok) console.warn("Payment verification pending; the webhook will confirm it.");
          router.push(`/orders/${res.publicId}`);
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", (ev) => {
        setError(ev.error?.description ?? "Payment failed. Please try again.");
        setBusy(false);
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
      <div className="space-y-9 sm:space-y-10">
        {/* Phones and tablets: what you're paying for, up front and collapsible */}
        <details className="group -mx-5 border-y border-line bg-cream sm:-mx-6 lg:hidden">
          <summary className="flex items-center justify-between gap-4 px-5 py-4 text-sm sm:px-6">
            <span className="flex items-center gap-2">
              <span className="group-open:hidden">Show order summary</span>
              <span className="hidden group-open:inline">Hide order summary</span>
              <Icon name="chevron" className="chevron h-4 w-4 transition-transform" />
            </span>
            <span className="font-medium">{formatPrice(total)}</span>
          </summary>
          <div className="px-5 pb-5 sm:px-6">{items}</div>
        </details>

        <fieldset className="space-y-4">
          <legend className="mb-3 font-serif text-2xl sm:mb-4">Contact</legend>
          <input name="name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" required placeholder="Full name" aria-label="Full name" className={input} />
          <div className="grid gap-4 sm:grid-cols-2">
            <input name="email" type="email" autoComplete="email" enterKeyHint="next" required placeholder="Email" aria-label="Email" className={input} />
            <input name="phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" required placeholder="Mobile number" aria-label="Mobile number" className={input} />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 font-serif text-2xl sm:mb-4">Delivery address</legend>
          <input name="line1" autoComplete="address-line1" required placeholder="House no., street, area" aria-label="Address line 1" className={input} />
          <input name="line2" autoComplete="address-line2" placeholder="Landmark (optional)" aria-label="Address line 2" className={input} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <input name="city" autoComplete="address-level2" enterKeyHint="next" required placeholder="City" aria-label="City" className={`${input} col-span-2 sm:col-span-1`} />
            <input name="state" autoComplete="address-level1" enterKeyHint="next" required placeholder="State" aria-label="State" className={input} />
            <input name="pincode" autoComplete="postal-code" inputMode="numeric" maxLength={6} enterKeyHint="done" required placeholder="PIN code" aria-label="PIN code" className={input} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 font-serif text-2xl sm:mb-4">Payment</legend>
          <div className="space-y-3">
            {onlineEnabled && (
              <label className={`flex cursor-pointer items-center gap-3 border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${method === "razorpay" ? "border-ink" : "border-line"}`}>
                <input type="radio" name="method" checked={method === "razorpay"} onChange={() => setMethod("razorpay")} />
                <span>
                  <span className="block text-sm font-medium">Pay online</span>
                  <span className="block text-xs text-muted">UPI, cards, netbanking, wallets via Razorpay</span>
                </span>
              </label>
            )}
            {codEnabled && (
              <label className={`flex cursor-pointer items-center gap-3 border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${method === "cod" ? "border-ink" : "border-line"}`}>
                <input type="radio" name="method" checked={method === "cod"} onChange={() => setMethod("cod")} />
                <span>
                  <span className="block text-sm font-medium">Cash on delivery</span>
                  <span className="block text-xs text-muted">
                    {site.codFee > 0 ? `${formatPrice(site.codFee)} COD fee applies` : "Pay when it arrives"}
                  </span>
                </span>
              </label>
            )}
            {manualEnabled && (onlineEnabled || codEnabled ? (
              <label className={`flex cursor-pointer items-center gap-3 border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${method === "manual" ? "border-ink" : "border-line"}`}>
                <input type="radio" name="method" checked={method === "manual"} onChange={() => setMethod("manual")} />
                <span>
                  <span className="block text-sm font-medium">Google Pay</span>
                  <span className="block text-xs text-muted">We call or message you to take payment</span>
                </span>
              </label>
            ) : (
              <div className="border border-line p-4">
                <p className="text-sm font-medium">No payment needed now</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Place your order and we&apos;ll call or WhatsApp you on your mobile number to take payment by Google Pay. Your order is confirmed once you&apos;ve paid.
                </p>
              </div>
            ))}
          </div>
        </fieldset>
      </div>

      <aside className="-mx-5 h-fit space-y-5 bg-cream p-5 sm:mx-0 sm:p-6 lg:sticky lg:top-24">
        <h2 className="hidden font-serif text-2xl lg:block">Order summary</h2>
        <div className="hidden lg:block">{items}</div>
        <div className="lg:border-t lg:border-line lg:pt-4">
          {coupon ? (
            <div className="flex items-start justify-between gap-3 border border-dashed border-gold-dark/60 bg-ivory/70 px-3 py-2.5 text-sm">
              <p>
                <span className="font-mono font-medium">{coupon.code}</span> applied
                <span className="block text-xs text-muted">{coupon.summary}</span>
                {stale && (
                  <button type="button" onClick={() => void applyCoupon(coupon.code)} className="mt-1 text-xs text-gold-dark underline underline-offset-4">
                    {checking ? "Checking…" : "Your bag changed. Update the discount"}
                  </button>
                )}
              </p>
              <button type="button" onClick={() => setCoupon(null)} className="-my-1 shrink-0 px-1 py-1 text-xs uppercase tracking-[0.12em] text-muted underline-offset-4 hover:text-ink hover:underline">
                Remove
              </button>
            </div>
          ) : (
            <div>
              <label htmlFor="coupon" className="text-xs uppercase tracking-[0.14em] text-muted">Offer code</label>
              <div className="mt-1.5 flex">
                <input
                  id="coupon"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    // Enter applies the code instead of placing the order.
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (code.trim()) void applyCoupon(code);
                    }
                  }}
                  autoComplete="off"
                  autoCapitalize="characters"
                  enterKeyHint="done"
                  placeholder="Enter code"
                  aria-describedby={couponError ? "coupon-error" : undefined}
                  className="min-w-0 flex-1 border border-line bg-white px-3 py-2.5 font-mono text-sm uppercase outline-none placeholder:font-sans placeholder:normal-case focus:border-gold-dark"
                />
                <button type="button" onClick={() => void applyCoupon(code)} disabled={!code.trim() || checking} className="shrink-0 border border-l-0 border-ink bg-ink px-4 text-[0.7rem] uppercase tracking-[0.16em] text-ivory disabled:opacity-50">
                  {checking ? "…" : "Apply"}
                </button>
              </div>
              {couponError && <p id="coupon-error" role="alert" className="mt-1.5 text-xs text-red-700">{couponError}</p>}
            </div>
          )}
        </div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
          {discount > 0 && <div className="flex justify-between text-gold-dark"><dt>Discount</dt><dd>−{formatPrice(discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping ? formatPrice(shipping) : "Free"}</dd></div>
          {codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPrice(codFee)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-3 text-base font-medium">
            <dt>Total</dt><dd>{formatPrice(total)}</dd>
          </div>
        </dl>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy || (!onlineEnabled && !codEnabled && !manualEnabled)} className="btn btn-dark w-full disabled:opacity-60">
          {busy ? "Please wait…" : method === "razorpay" ? "Pay now" : "Place order"}
        </button>
        <p className="text-xs text-muted">Prices and stock are confirmed when you place the order.</p>
      </aside>
    </form>
  );
}

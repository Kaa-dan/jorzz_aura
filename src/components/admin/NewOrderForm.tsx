"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createOrder, type FormState } from "@/app/admin/actions";
import { stockFor, type Variant } from "@/lib/products";
import { formatPrice, site } from "@/lib/site";
import { Badge, Card, FormStatus, hintCls, inputCls, labelCls } from "./ui";

export type PickProduct = {
  slug: string;
  name: string;
  sku?: string;
  price: number;
  stock: number;
  option?: { name: string; values: string[] };
  variants?: Variant[];
  image?: string;
  hidden: boolean;
};

type Line = { slug: string; optionValue?: string; qty: number };
const MAX_QTY = 100;

/**
 * Starts afresh after each saved order. Next keeps visited pages mounted in the
 * background, so without this the last sale would still be filled in next time.
 */
export function NewOrderForm({ products }: { products: PickProduct[] }) {
  const router = useRouter();
  const [round, setRound] = useState(0);
  return (
    <OrderForm
      key={round}
      products={products}
      onSaved={(id) => {
        setRound((n) => n + 1);
        router.push(`/admin/orders/${id}`);
      }}
    />
  );
}

function OrderForm({ products, onSaved }: { products: PickProduct[]; onSaved: (id: string) => void }) {
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  const [channel, setChannel] = useState<"store" | "phone">("store");
  const [payment, setPayment] = useState<"cash" | "manual" | "card" | "later">("cash");
  const [lines, setLines] = useState<Line[]>([]);
  const [q, setQ] = useState("");
  const [discount, setDiscount] = useState("");
  const [shippingEdit, setShippingEdit] = useState<string | null>(null);
  // Sent with every attempt, so pressing the button twice can't record the sale twice.
  const [token] = useState(() => crypto.randomUUID());

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const store = channel === "store";
  const subtotal = lines.reduce((n, l) => n + (bySlug.get(l.slug)?.price ?? 0) * l.qty, 0);
  const off = Math.min(Math.max(0, Math.round(Number(discount) || 0)), subtotal);
  const shippingAuto = !lines.length || subtotal >= site.freeShippingThreshold ? 0 : site.shippingFee;
  const shipping = store ? 0 : shippingEdit === null ? shippingAuto : Math.max(0, Math.round(Number(shippingEdit) || 0));
  const total = subtotal - off + shipping;

  /** Pieces left for this line once the other lines have taken theirs. */
  const available = (l: Line, others: Line[]) => {
    const p = bySlug.get(l.slug)!;
    const perOption = !!p.variants?.length;
    const taken = others.filter((o) => o.slug === l.slug && (!perOption || o.optionValue === l.optionValue)).reduce((n, o) => n + o.qty, 0);
    return Math.min(MAX_QTY, stockFor(p, l.optionValue) - taken);
  };

  const add = (p: PickProduct, optionValue?: string) =>
    setLines((ls) => {
      const i = ls.findIndex((l) => l.slug === p.slug && l.optionValue === optionValue);
      const line = i < 0 ? { slug: p.slug, optionValue, qty: 0 } : ls[i];
      const others = ls.filter((l) => l !== line);
      if (available(line, others) <= line.qty) return ls;
      const next = { ...line, qty: line.qty + 1 };
      return i < 0 ? [...ls, next] : ls.map((l, j) => (j === i ? next : l));
    });

  const setQty = (i: number, qty: number) =>
    setLines((ls) => (qty <= 0 ? ls.filter((_, j) => j !== i) : ls.map((l, j) => (j === i ? { ...l, qty: Math.min(qty, Math.max(1, available(l, ls.filter((_, k) => k !== i)))) } : l))));

  const switchTo = (c: "store" | "phone") => {
    setChannel(c);
    setPayment(c === "store" ? "cash" : "later");
  };

  const term = q.trim().toLowerCase();
  const found = products.filter((p) => !term || `${p.name} ${p.sku ?? ""}`.toLowerCase().includes(term));
  const choice = (on: boolean) =>
    `flex min-h-11 cursor-pointer items-center gap-2 border px-4 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${on ? "border-ink bg-ink text-ivory" : "border-line bg-white"}`;
  const step = "flex h-9 w-9 items-center justify-center border border-line bg-white disabled:opacity-30";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const fd = new FormData(e.currentTarget);
        fd.set("token", token);
        fd.set("items", JSON.stringify(lines));
        fd.set("discount", String(off));
        fd.set("shipping", String(shipping));
        startTransition(async () => {
          const res = await createOrder(fd).catch(() => ({ error: "Couldn't reach the server. Check your connection and press the button again; the order won't be recorded twice." }));
          if ("id" in res) onSaved(res.id);
          else setState(res);
        });
      }}
      className="grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start lg:gap-6"
    >
      <div className="min-w-0 space-y-5 lg:space-y-6">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Type of order</legend>
          {([["store", "Store sale"], ["phone", "Phone / WhatsApp order"]] as const).map(([k, l]) => (
            <label key={k} className={choice(channel === k)}>
              <input type="radio" name="channel" value={k} checked={channel === k} onChange={() => switchTo(k)} className="sr-only" />
              {l}
            </label>
          ))}
        </fieldset>

        <Card title="Add products" description="Stock is shared with the website.">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Search name or SKU"
            aria-label="Search products"
            className={`${inputCls} mt-0`}
          />
          <ul className="mt-3 max-h-96 divide-y divide-line overflow-y-auto border-y border-line">
            {found.map((p) => (
              <li key={p.slug} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="relative block h-14 w-11 shrink-0 overflow-hidden bg-cream">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                  {p.image && <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{p.name}</span> {p.hidden && <Badge>Not on website</Badge>}
                  <span className="block text-xs text-muted">
                    {formatPrice(p.price)} · {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}{p.sku ? ` · ${p.sku}` : ""}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {(p.option?.values.length ? p.option.values : [undefined]).map((v) => (
                    <button
                      key={v ?? ""}
                      type="button"
                      onClick={() => add(p, v)}
                      disabled={stockFor(p, v) <= 0}
                      aria-label={`Add ${p.name}${v ? `, ${p.option!.name} ${v}` : ""}`}
                      className="min-h-9 min-w-10 border border-ink px-3 text-xs hover:bg-ink hover:text-ivory disabled:border-line disabled:text-muted disabled:line-through disabled:hover:bg-transparent"
                    >
                      {v ?? "Add"}
                    </button>
                  ))}
                </span>
              </li>
            ))}
            {!found.length && <li className="py-6 text-center text-sm text-muted">No products found.</li>}
          </ul>
        </Card>

        <Card title="Customer" description={store ? "Optional for walk-in customers." : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelCls}>Name<input name="name" required={!store} maxLength={80} autoComplete="off" className={inputCls} placeholder={store ? "Walk-in customer" : undefined} /></label>
            <label className={labelCls}>Mobile number<input name="phone" type="tel" inputMode="tel" required={!store} autoComplete="off" className={inputCls} /></label>
            {!store && (
              <>
                <label className={`${labelCls} sm:col-span-2`}>Address<input name="line1" required maxLength={160} autoComplete="off" placeholder="House no., street, area" className={inputCls} /></label>
                <label className={labelCls}>Landmark (optional)<input name="line2" maxLength={160} autoComplete="off" className={inputCls} /></label>
                <label className={labelCls}>City<input name="city" required maxLength={60} autoComplete="off" className={inputCls} /></label>
                <label className={labelCls}>State<input name="state" required maxLength={60} autoComplete="off" defaultValue="Kerala" className={inputCls} /></label>
                <label className={labelCls}>PIN code<input name="pincode" required inputMode="numeric" maxLength={6} autoComplete="off" className={inputCls} /></label>
              </>
            )}
            <label className={`${labelCls} sm:col-span-2`}>Note (optional)<input name="note" maxLength={200} autoComplete="off" className={inputCls} /><span className={hintCls}>Only you see this.</span></label>
          </div>
        </Card>
      </div>

      <Card title="Bill" className="lg:sticky lg:top-8">
        {lines.length ? (
          <ul className="divide-y divide-line border-y border-line text-sm">
            {lines.map((l, i) => {
              const p = bySlug.get(l.slug)!;
              return (
                <li key={`${l.slug}-${l.optionValue ?? ""}`} className="py-3">
                  <div className="flex justify-between gap-3">
                    <span>{p.name}{l.optionValue && <span className="block text-xs text-muted">{p.option?.name}: {l.optionValue}</span>}</span>
                    <span className="shrink-0">{formatPrice(p.price * l.qty)}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" className={step} onClick={() => setQty(i, l.qty - 1)} aria-label={`One less ${p.name}`}>−</button>
                    <span className="w-8 text-center" aria-live="polite">{l.qty}</span>
                    <button type="button" className={step} onClick={() => setQty(i, l.qty + 1)} disabled={l.qty >= available(l, lines.filter((x) => x !== l))} aria-label={`One more ${p.name}`}>+</button>
                    <button type="button" onClick={() => setQty(i, 0)} className="ml-auto px-1 py-2 text-xs text-muted underline underline-offset-4 hover:text-red-700">Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border border-dashed border-line p-5 text-center text-sm text-muted">Add a product to start.</p>
        )}

        <div className={`mt-4 grid gap-3 ${store ? "" : "grid-cols-2"}`}>
          <label className={labelCls}>Discount (₹)<input type="number" inputMode="numeric" min={0} step={1} value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className={inputCls} /></label>
          {!store && <label className={labelCls}>Shipping (₹)<input type="number" inputMode="numeric" min={0} step={1} value={shippingEdit ?? shippingAuto} onChange={(e) => setShippingEdit(e.target.value)} className={inputCls} /></label>}
        </div>

        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
          {off > 0 && <div className="flex justify-between text-green-800"><dt>Discount</dt><dd>−{formatPrice(off)}</dd></div>}
          {!store && <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping ? formatPrice(shipping) : "Free"}</dd></div>}
          <div className="flex justify-between pt-1 text-lg font-medium"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
        </dl>

        <fieldset className="mt-5">
          <legend className={`${labelCls} mb-2`}>{store ? "Paid by" : "Payment"}</legend>
          <div className="flex flex-wrap gap-2">
            {([...(store ? [] : [["later", "Not paid yet"]]), ["cash", "Cash"], ["manual", "Google Pay"], ["card", "Card"]] as [typeof payment, string][]).map(([k, l]) => (
              <label key={k} className={choice(payment === k)}>
                <input type="radio" name="payment" value={k} checked={payment === k} onChange={() => setPayment(k)} className="sr-only" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={pending || !lines.length} className="btn btn-dark mt-5 w-full disabled:opacity-60">
          {pending ? "Saving…" : store ? "Complete sale" : "Create order"}
        </button>
        <p className="mt-2 text-xs text-muted">
          {store ? "Marked as paid and handed over." : payment === "later" ? "Saved as awaiting payment, with the items reserved." : "Saved as paid and ready to ship."}
        </p>
        <div className="mt-3"><FormStatus state={state} /></div>
        <Link href="/admin/orders" className="mt-3 block text-center text-xs text-muted underline underline-offset-4">Cancel</Link>
      </Card>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveCoupon } from "@/app/admin/actions";
import { formatPrice } from "@/lib/site";
import { Card, FormStatus, hintCls, inputCls, labelCls } from "./ui";
import { keepFormSubmit } from "./useKeepForm";

export type CouponFormValues = {
  id: string;
  code: string;
  description: string;
  type: "percent" | "flat" | "free_shipping";
  value: number;
  minSubtotal: number;
  maxDiscount?: number;
  startsAt: string;
  endsAt: string;
  usageLimit?: number;
  perCustomer?: number;
  active: boolean;
  featured: boolean;
  used: number;
};

export function CouponForm({ coupon }: { coupon?: CouponFormValues }) {
  const [state, action, pending] = useActionState(saveCoupon, undefined);
  const c = coupon;
  const [type, setType] = useState(c?.type ?? "percent");
  const [value, setValue] = useState(String(c?.value ?? ""));
  const [min, setMin] = useState(String(c?.minSubtotal ?? 0));
  const [cap, setCap] = useState(c?.maxDiscount?.toString() ?? "");

  const v = Number(value) || 0;
  const example = Math.max(Number(min) || 0, 1500);
  const off = type === "percent" ? Math.min(Math.round((example * v) / 100), Number(cap) || Infinity) : type === "flat" ? Math.min(v, example) : 0;

  return (
    <form onSubmit={keepFormSubmit(action)} className="max-w-3xl space-y-5 sm:space-y-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Card title="Code">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            Code
            <input name="code" required defaultValue={c?.code} placeholder="AURA10" autoCapitalize="characters" className={`${inputCls} font-mono uppercase`} />
            <span className={hintCls}>What shoppers type at checkout. Letters, numbers, - and _.</span>
          </label>
          <label className={labelCls}>
            Shown to shoppers
            <input name="description" defaultValue={c?.description} maxLength={80} placeholder="10% off your first order" className={inputCls} />
            <span className={hintCls}>Leave empty to describe it automatically.</span>
          </label>
        </div>
      </Card>

      <Card title="Discount">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Type</legend>
          {([["percent", "Percentage off"], ["flat", "Fixed amount off"], ["free_shipping", "Free shipping"]] as const).map(([k, l]) => (
            <label key={k} className={`flex min-h-11 cursor-pointer items-center gap-2 border px-4 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${type === k ? "border-ink bg-ink text-ivory" : "border-line"}`}>
              <input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} className="sr-only" />
              {l}
            </label>
          ))}
        </fieldset>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {type !== "free_shipping" && (
            <label className={labelCls}>
              {type === "percent" ? "Percent off" : "Rupees off"}
              <input name="value" type="number" inputMode="numeric" min={1} max={type === "percent" ? 90 : undefined} required value={value} onChange={(e) => setValue(e.target.value)} className={inputCls} />
            </label>
          )}
          {type === "percent" && (
            <label className={labelCls}>
              Maximum discount (₹)
              <input name="maxDiscount" type="number" inputMode="numeric" min={1} value={cap} onChange={(e) => setCap(e.target.value)} placeholder="No cap" className={inputCls} />
            </label>
          )}
          <label className={labelCls}>
            Minimum order (₹)
            <input name="minSubtotal" type="number" inputMode="numeric" min={0} value={min} onChange={(e) => setMin(e.target.value)} className={inputCls} />
          </label>
        </div>
        {type !== "free_shipping" && v > 0 && (
          <p className="mt-4 bg-cream/60 px-3 py-2 text-sm">
            On a {formatPrice(example)} order the shopper saves <b className="font-medium">{formatPrice(off)}</b> and pays {formatPrice(example - off)}.
          </p>
        )}
      </Card>

      <Card title="Limits and schedule" description="All optional. Times are India time.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Starts<input name="startsAt" type="datetime-local" defaultValue={c?.startsAt} className={inputCls} /></label>
          <label className={labelCls}>Ends<input name="endsAt" type="datetime-local" defaultValue={c?.endsAt} className={inputCls} /></label>
          <label className={labelCls}>
            Total uses allowed
            <input name="usageLimit" type="number" inputMode="numeric" min={1} defaultValue={c?.usageLimit} placeholder="Unlimited" className={inputCls} />
            {c && <span className={hintCls}>Used {c.used} {c.used === 1 ? "time" : "times"} so far.</span>}
          </label>
          <label className={labelCls}>
            Uses per customer
            <input name="perCustomer" type="number" inputMode="numeric" min={1} defaultValue={c?.perCustomer} placeholder="Unlimited" className={inputCls} />
            <span className={hintCls}>Matched on mobile number. Use 1 for first-order codes.</span>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="h-4 w-4 accent-[var(--color-ink)]" /> Active</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="featured" defaultChecked={c?.featured} className="h-4 w-4 accent-[var(--color-ink)]" /> Advertise in the announcement bar</label>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-dark disabled:opacity-60">{pending ? "Saving…" : c ? "Save offer" : "Create offer"}</button>
        <Link href="/admin/offers" className="btn btn-outline">Cancel</Link>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

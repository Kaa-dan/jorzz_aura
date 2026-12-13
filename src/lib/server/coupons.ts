import "server-only";
import { formatPrice } from "@/lib/site";
import { collections, type CouponDoc } from "./db";

export class CouponError extends Error {}

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

export type CouponStatus = "active" | "scheduled" | "expired" | "used_up" | "off";

export function couponStatus(c: Pick<CouponDoc, "active" | "startsAt" | "endsAt" | "usageLimit" | "used">, now = new Date()): CouponStatus {
  if (!c.active) return "off";
  if (c.endsAt && c.endsAt < now) return "expired";
  if (c.usageLimit != null && c.used >= c.usageLimit) return "used_up";
  if (c.startsAt && c.startsAt > now) return "scheduled";
  return "active";
}

/** How much a coupon takes off. Free-shipping coupons take nothing off the subtotal. */
export function discountFor(c: Pick<CouponDoc, "type" | "value" | "maxDiscount">, subtotal: number) {
  if (c.type === "percent") {
    const d = Math.round((subtotal * c.value) / 100);
    return Math.min(d, c.maxDiscount ?? d, subtotal);
  }
  if (c.type === "flat") return Math.min(c.value, subtotal);
  return 0;
}

/** Plain-language summary, e.g. "10% off (up to ₹300) on orders over ₹999". */
export function describeCoupon(c: Pick<CouponDoc, "type" | "value" | "maxDiscount" | "minSubtotal">) {
  const what =
    c.type === "percent"
      ? `${c.value}% off${c.maxDiscount ? ` (up to ${formatPrice(c.maxDiscount)})` : ""}`
      : c.type === "flat"
        ? `${formatPrice(c.value)} off`
        : "Free shipping";
  return c.minSubtotal > 0 ? `${what} on orders over ${formatPrice(c.minSubtotal)}` : what;
}

/**
 * Finds a coupon and checks it applies. Throws CouponError with a message the
 * shopper can read. Pass `phone` to enforce the per-customer limit.
 */
export async function findApplicableCoupon(rawCode: string, subtotal: number, phone?: string) {
  const code = normalizeCode(rawCode);
  if (!code) throw new CouponError("Enter a code.");
  const { coupons, orders } = await collections();
  const c = await coupons.findOne({ code });
  if (!c) throw new CouponError(`"${code}" isn't a valid code.`);
  const status = couponStatus(c);
  if (status === "scheduled") throw new CouponError(`${code} isn't active yet.`);
  if (status !== "active") throw new CouponError(`${code} has expired.`);
  if (subtotal < c.minSubtotal) {
    throw new CouponError(`${code} needs an order of at least ${formatPrice(c.minSubtotal)}.`);
  }
  if (phone && c.perCustomer) {
    const used = await orders.countDocuments({
      "coupon.code": code,
      "customer.phone": phone,
      // Manual orders hold the coupon from the moment they are placed.
      $or: [{ status: { $in: ["paid", "confirmed", "shipped", "delivered"] } }, { status: "pending_payment", paymentMethod: "manual" }],
    });
    if (used >= c.perCustomer) throw new CouponError(`You've already used ${code}.`);
  }
  return c;
}

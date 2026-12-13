import "server-only";
import { ObjectId } from "mongodb";
import { revalidateTag } from "next/cache";
import { site } from "@/lib/site";
import { PRODUCTS_TAG } from "./catalog";
import { CouponError, discountFor, findApplicableCoupon } from "./coupons";
import { collections, type OrderDoc, type OrderItem, type ProductDoc, type StockMoveDoc } from "./db";

export type CartInput = { slug: string; optionValue?: string; qty: number }[];

export class CheckoutError extends Error {}

/** Re-prices a cart from the database. Never trust prices sent by the browser. */
export async function quoteCart(
  input: CartInput,
  method: OrderDoc["paymentMethod"],
  opts: { couponCode?: string; phone?: string; includeHidden?: boolean } = {},
) {
  const { products } = await collections();
  const slugs = [...new Set(input.map((i) => i.slug))];
  const docs = await products.find({ slug: { $in: slugs }, ...(opts.includeHidden ? {} : { active: { $ne: false } }) }).toArray();
  const bySlug = new Map(docs.map((d) => [d.slug, d]));

  const items: OrderItem[] = [];
  const wanted = new Map<string, number>();
  for (const line of input) {
    const p = bySlug.get(line.slug);
    if (!p) throw new CheckoutError("A product in your bag is no longer available.");
    if (p.option?.values?.length) {
      if (!line.optionValue || !p.option.values.includes(line.optionValue)) {
        throw new CheckoutError(`Please choose a valid ${p.option.name.toLowerCase()} for ${p.name}.`);
      }
    }
    // Stock is tracked per option value when the product has variants.
    const key = variantOf(p, line.optionValue) ? `${p.slug}\u0000${line.optionValue}` : p.slug;
    wanted.set(key, (wanted.get(key) ?? 0) + line.qty);
    items.push({
      slug: p.slug,
      name: p.name,
      price: p.price,
      qty: line.qty,
      ...(p.option?.values?.length ? { optionName: p.option.name, optionValue: line.optionValue } : {}),
      ...(p.costPrice != null ? { cost: p.costPrice } : {}),
    });
  }
  for (const [key, qty] of wanted) {
    const [slug, value] = key.split("\u0000");
    const p = bySlug.get(slug)!;
    const left = value ? (variantOf(p, value)?.stock ?? 0) : (p.stock ?? 0);
    const label = value ? `${p.name} (${p.option?.name ?? "option"} ${value})` : p.name;
    if (left < qty) {
      throw new CheckoutError(left > 0 ? `Only ${left} of ${label} left in stock.` : `${label} is sold out.`);
    }
  }

  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  let shipping = subtotal >= site.freeShippingThreshold ? 0 : site.shippingFee;
  let discount = 0;
  let coupon: OrderDoc["coupon"];
  if (opts.couponCode?.trim()) {
    try {
      const c = await findApplicableCoupon(opts.couponCode, subtotal, opts.phone);
      discount = discountFor(c, subtotal);
      if (c.type === "free_shipping") shipping = 0;
      coupon = { code: c.code, type: c.type, value: c.value };
    } catch (err) {
      if (err instanceof CouponError) throw new CheckoutError(err.message);
      throw err;
    }
  }
  const codFee = method === "cod" ? site.codFee : 0;
  return { items, subtotal, discount, coupon, shipping, codFee, total: subtotal - discount + shipping + codFee };
}

function variantOf(p: Pick<ProductDoc, "variants">, value?: string) {
  return value ? p.variants?.find((v) => v.value === value) : undefined;
}

type MoveInput = Omit<StockMoveDoc, "_id" | "createdAt">;

/** Records stock changes. Logging never blocks an order. */
export async function logMoves(moves: MoveInput[]) {
  if (!moves.length) return;
  const { stockMoves } = await collections();
  const now = new Date();
  await stockMoves.insertMany(moves.map((m) => ({ ...m, _id: new ObjectId(), createdAt: now }))).catch((err) => {
    console.error("stock move log failed", err);
  });
}

/**
 * Changes stock for one order line: the option value's stock and the product
 * total move together. With `guard`, only applies if enough stock remains.
 */
async function moveStock(slug: string, value: string | undefined, delta: number, guard: boolean) {
  const { products } = await collections();
  const hasVariant = value ? await products.countDocuments({ slug, "variants.value": value }, { limit: 1 }) : 0;
  const filter = hasVariant
    ? { slug, variants: { $elemMatch: guard ? { value, stock: { $gte: -delta } } : { value } } }
    : { slug, ...(guard ? { stock: { $gte: -delta } } : {}) };
  const update = hasVariant ? { $inc: { "variants.$.stock": delta, stock: delta } } : { $inc: { stock: delta } };
  const doc = await products.findOneAndUpdate(filter, update, {
    returnDocument: "after",
    projection: { _id: 1, name: 1, stock: 1, variants: 1 },
  });
  if (!doc) return null;
  const after = hasVariant ? doc.variants?.find((v) => v.value === value)?.stock : doc.stock;
  return { productId: doc._id, name: doc.name, after, variant: hasVariant ? value : undefined };
}

export async function nextOrderNumber() {
  const { counters } = await collections();
  const res = await counters.findOneAndUpdate(
    { _id: "order" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `JA${1000 + (res?.seq ?? 1)}`;
}

/**
 * Decrements stock once per order. Each decrement only applies while enough
 * stock remains, so stock never goes negative; shortfalls are flagged on the order.
 */
async function commitStock(order: OrderDoc) {
  const { orders } = await collections();
  const claim = await orders.updateOne(
    { _id: order._id, stockCommitted: false },
    { $set: { stockCommitted: true, updatedAt: new Date() } },
  );
  if (claim.modifiedCount !== 1) return; // already done by another request

  let issue = false;
  const moves: MoveInput[] = [];
  for (const item of order.items) {
    const r = await moveStock(item.slug, item.optionValue, -item.qty, true);
    if (!r) {
      issue = true;
      continue;
    }
    moves.push({ productId: r.productId, slug: item.slug, name: r.name, variant: r.variant, delta: -item.qty, after: r.after, reason: "sale", orderNumber: order.number, by: order.createdBy });
  }
  if (issue) await orders.updateOne({ _id: order._id }, { $set: { stockIssue: true } });
  if (order.coupon) {
    const { coupons } = await collections();
    await coupons.updateOne({ code: order.coupon.code }, { $inc: { used: 1 } });
  }
  await logMoves(moves);
  revalidateTag(PRODUCTS_TAG, "max");
}

/** Puts a cancelled order's stock back, once, and frees its coupon use. */
export async function releaseStock(order: OrderDoc, by?: string) {
  const { orders, coupons } = await collections();
  const claim = await orders.updateOne({ _id: order._id, stockCommitted: true }, { $set: { stockCommitted: false } });
  if (claim.modifiedCount !== 1) return false;
  const moves: MoveInput[] = [];
  for (const item of order.items) {
    const r = await moveStock(item.slug, item.optionValue, item.qty, false);
    if (r) moves.push({ productId: r.productId, slug: item.slug, name: r.name, variant: r.variant, delta: item.qty, after: r.after, reason: "cancel", orderNumber: order.number, by });
  }
  if (order.coupon) await coupons.updateOne({ code: order.coupon.code, used: { $gt: 0 } }, { $inc: { used: -1 } });
  await logMoves(moves);
  return true;
}

/** Marks a Razorpay order paid. Safe to call from both the checkout handler and the webhook. */
export async function markPaid(razorpayOrderId: string, paymentId: string) {
  const { orders } = await collections();
  const order = await orders.findOneAndUpdate(
    { "razorpay.orderId": razorpayOrderId, status: "pending_payment" },
    { $set: { status: "paid", "razorpay.paymentId": paymentId, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  const current = order ?? (await orders.findOne({ "razorpay.orderId": razorpayOrderId }));
  if (current && (current.status === "paid" || current.status === "shipped" || current.status === "delivered")) {
    await commitStock(current);
  }
  return current;
}

/** Reserves stock for orders that aren't paid online: cash on delivery and manual payment. */
export async function reserveOrderStock(order: OrderDoc) {
  await commitStock(order);
}

export async function getOrderByPublicId(publicId: string) {
  const { orders } = await collections();
  return orders.findOne({ publicId });
}

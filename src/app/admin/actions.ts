"use server";

import { createHash } from "node:crypto";
import { MongoServerError, ObjectId } from "mongodb";
import { refresh, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/password";
import { assertAdminHost, requireAdmin } from "@/lib/server/auth";
import { indianMobile } from "@/lib/phone";
import { PRODUCTS_TAG } from "@/lib/server/catalog";
import { CATEGORIES_TAG } from "@/lib/server/categories";
import { CONTENT_TAG } from "@/lib/server/content";
import { normalizeCode } from "@/lib/server/coupons";
import { collections, type OrderDoc, type OrderStatus, type ProductDoc, type StockReason } from "@/lib/server/db";
import { CheckoutError, logMoves, nextOrderNumber, quoteCart, releaseStock, reserveOrderStock } from "@/lib/server/orders";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession } from "@/lib/session-token";
import { formatCost } from "@/lib/site";

export type FormState = { error?: string; message?: string } | undefined;

// ---- Auth ------------------------------------------------------------------

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
let dummyHash: Promise<string> | undefined;

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertAdminHost();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fail = { error: "Incorrect email or password." };
  if (!email || !password) return fail;

  const { admins } = await collections();
  const admin = await admins.findOne({ email });
  if (!admin) {
    // Spend the same time as a real check so emails can't be probed by timing.
    await verifyPassword(password, await (dummyHash ??= hashPassword("not-a-real-password")));
    return fail;
  }
  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    return { error: `Too many attempts. Try again in ${LOCK_MINUTES} minutes.` };
  }
  if (!(await verifyPassword(password, admin.passwordHash))) {
    const attempts = (admin.failedLogins ?? 0) + 1;
    await admins.updateOne(
      { _id: admin._id },
      attempts >= MAX_ATTEMPTS
        ? { $set: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } }
        : { $set: { failedLogins: attempts } },
    );
    return fail;
  }

  await admins.updateOne({ _id: admin._id }, { $set: { failedLogins: 0 }, $unset: { lockedUntil: "" } });
  (await cookies()).set(SESSION_COOKIE, await signSession(admin._id.toHexString(), admin.email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}

// ---- Shared ----------------------------------------------------------------

const lines = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);
const blankToUndefined = (v: unknown) => (v === "" || v == null ? undefined : v);
const optionalInt = (min = 0) => z.preprocess(blankToUndefined, z.coerce.number().int().min(min).optional());
/** <input type="datetime-local"> values are in India time. */
const optionalDate = z.preprocess(
  (v) => (typeof v === "string" && v ? new Date(`${v}:00+05:30`) : undefined),
  z.date().optional().refine((d) => !d || !Number.isNaN(d.getTime()), "Enter a valid date."),
);
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^\/media\/[0-9a-f]{24}\.(webp|jpg|png|avif)$/.test(v) || /^\/[\w\-./]+$/.test(v) || /^https:\/\//.test(v), "Invalid image.");
const link = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//.test(v), "Links must start with / or https://");

const round2 = (n: number) => Math.round(n * 100) / 100;
/** $unset spec for the given fields. */
const unsetFields = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, "" as const]));
const idOf = (fd: FormData) => {
  const id = String(fd.get("id") ?? "");
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
};

// ---- Products --------------------------------------------------------------

// Every rule names its field, so the admin can tell what to fix.
const text = (label: string, max: number) => z.string().trim().max(max, `${label} is too long (${max} characters at most).`);
const requiredText = (label: string, max: number) => text(label, max).min(2, `${label} is required.`);
const wholeNumber = (label: string, max: number) =>
  z.coerce
    .number(`${label} must be a number.`)
    .int(`${label} must be a whole number.`)
    .min(0, `${label} can't be negative.`)
    .max(max, `${label} is too high.`);
/** Optional amount: blank and 0 both mean "not set". */
const blankOrZero = (v: unknown) => (v == null || String(v).trim() === "" || Number(v) === 0 ? undefined : v);

const productSchema = z.object({
  name: requiredText("Name", 100),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Enter a URL slug using English letters or numbers, e.g. butterfly-necklace.")
    .max(120, "URL slug is too long (120 characters at most)."),
  category: z.string().min(1, "Choose a category."),
  price: z.coerce
    .number("Selling price must be a number.")
    .int("Selling price must be a whole number of rupees.")
    .positive("Selling price must be greater than 0.")
    .max(10_000_000, "Selling price is too high."),
  compareAtPrice: z.preprocess(blankOrZero, wholeNumber("MRP", 10_000_000).optional()),
  costPrice: z.preprocess(
    blankToUndefined,
    z.coerce.number("Cost price must be a number.").min(0, "Cost price can't be negative.").max(10_000_000, "Cost price is too high.").optional(),
  ),
  sku: text("SKU", 40),
  supplier: text("Supplier", 80),
  weightGrams: z.preprocess(
    blankOrZero,
    z.coerce.number("Weight must be a number.").positive("Weight can't be negative.").max(5000, "Weight must be 5000 g or less.").optional(),
  ),
  lowStockAt: wholeNumber("Low-stock alert", 1000),
  stock: wholeNumber("Stock", 1_000_000),
  short: requiredText("Short description", 140),
  description: requiredText("Description", 5000),
  details: z.string().transform(lines),
  optionName: text("Option name", 30),
  variants: z
    .array(z.object({ value: text("Each size or length", 20), stock: wholeNumber("Stock for each size or length", 1_000_000) }))
    .max(30, "Up to 30 sizes or lengths per product."),
  /** Separate stock per option value, or one shared count. */
  trackVariants: z.boolean(),
  images: z.array(imageUrl).max(12, "Up to 12 photos per product."),
  stone: z.enum(["none", "pearl", "zircon", "emerald", "ruby"], "Choose a stone."),
  tint: z.string().regex(/^#[0-9a-f]{6}$/i, "Tint must be a hex colour like #f4ede3."),
  bestseller: z.boolean(),
  isNew: z.boolean(),
  active: z.boolean(),
});

/** "Café Necklace " -> "cafe-necklace" */
function slugify(s: string) {
  return s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  const all = (k: string) => formData.getAll(k).map(String);
  const id = get("id");
  const values = all("variantValue");
  const stocks = all("variantStock");
  // Tidy whatever was typed (spaces, capitals, a pasted product link) instead of rejecting it.
  const typedSlug = slugify(get("slug").replace(/^.*\/products\//, ""));
  const parsed = productSchema.safeParse({
    name: get("name"),
    slug: typedSlug || slugify(get("name")),
    category: get("category"),
    price: get("price"),
    compareAtPrice: get("compareAtPrice"),
    costPrice: get("costPrice"),
    sku: get("sku"),
    supplier: get("supplier"),
    weightGrams: get("weightGrams"),
    lowStockAt: get("lowStockAt") || "5",
    stock: get("stock") || "0",
    short: get("short"),
    description: get("description"),
    details: get("details"),
    optionName: get("optionName"),
    variants: values.map((value, i) => ({ value, stock: stocks[i] || "0" })).filter((v) => v.value.trim()),
    trackVariants: formData.get("trackVariants") === "on",
    images: all("images").filter(Boolean),
    stone: get("stone") || "none",
    tint: get("tint") || "#f4ede3",
    bestseller: formData.get("bestseller") === "on",
    isNew: formData.get("isNew") === "on",
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { error: [...new Set(parsed.error.issues.map((i) => i.message))].join(" ") };
  const { optionName, variants, trackVariants, compareAtPrice: mrp, costPrice, sku, supplier, weightGrams, images, ...rest } = parsed.data;
  // MRP equal to the selling price simply means there is no discount to show.
  const compareAtPrice = mrp === rest.price ? undefined : mrp;
  if (compareAtPrice && compareAtPrice < rest.price) {
    return { error: "MRP must be higher than the selling price (or left empty)." };
  }
  if (variants.length && !optionName) return { error: "Give the option a name, e.g. Size or Length." };
  if (new Set(variants.map((v) => v.value.toLowerCase())).size !== variants.length) {
    return { error: "Each option value can only be listed once." };
  }

  const hasOption = variants.length > 0;
  const hasVariants = hasOption && trackVariants;
  const stock = hasVariants ? variants.reduce((n, v) => n + v.stock, 0) : rest.stock;
  const doc: Omit<ProductDoc, "_id" | "createdAt"> = {
    ...rest,
    stock,
    compareAtPrice,
    costPrice: costPrice != null ? round2(costPrice) : undefined,
    sku: sku || undefined,
    supplier: supplier || undefined,
    weightGrams,
    images,
    image: images[0],
    option: hasOption ? { name: optionName, values: variants.map((v) => v.value) } : undefined,
    variants: hasVariants ? variants : undefined,
    updatedAt: new Date(),
  };

  const { products, categories } = await collections();
  if (!(await categories.findOne({ slug: doc.category }, { projection: { _id: 1 } }))) return { error: "Choose a category." };
  const clash = await products.findOne({ slug: doc.slug }, { projection: { _id: 1 } });
  if (clash && clash._id.toHexString() !== id) return { error: `Another product already uses the slug "${doc.slug}".` };
  if (sku) {
    const skuClash = await products.findOne({ sku }, { projection: { _id: 1 } });
    if (skuClash && skuClash._id.toHexString() !== id) return { error: `Another product already uses the SKU "${sku}".` };
  }

  // Stock typed into this form is logged, so the inventory history stays complete.
  const before = id && ObjectId.isValid(id) ? await products.findOne({ _id: new ObjectId(id) }) : null;
  if (id && !before) return { error: "Unknown product." };
  const _id = before?._id ?? new ObjectId();
  const moves = stockDiff(before, doc).map((m) => ({
    ...m,
    productId: _id,
    slug: doc.slug,
    name: doc.name,
    reason: (before ? "adjustment" : "initial") as StockReason,
    note: !before
      ? undefined
      : !!before.variants?.length !== !!doc.variants?.length
        ? doc.variants?.length
          ? `Switched to stock per ${doc.option?.name.toLowerCase() ?? "option"}`
          : "Switched to one shared stock count"
        : "Edited in product form",
    unitCost: before ? undefined : doc.costPrice,
    by: admin.email,
  }));

  if (before) {
    const unset = unsetFields(
      (["compareAtPrice", "costPrice", "sku", "supplier", "weightGrams", "option", "variants", "image"] as const).filter((k) => doc[k] === undefined),
    );
    const set = Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined));
    await products.updateOne({ _id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
  } else {
    await products.insertOne({ ...doc, _id, createdAt: new Date() });
  }
  await logMoves(moves);
  updateTag(PRODUCTS_TAG);
  redirect("/admin/products");
}

/** Stock changes between the saved product and the form, per option value. */
function stockDiff(before: ProductDoc | null, after: Pick<ProductDoc, "stock" | "variants">) {
  const count = (p: Pick<ProductDoc, "stock" | "variants"> | null) =>
    new Map<string, number>(p?.variants?.length ? p.variants.map((v) => [v.value, v.stock]) : p ? [["", p.stock]] : []);
  const a = count(before);
  const b = count(after);
  const keys = new Set([...a.keys(), ...b.keys()]);
  return [...keys]
    .map((k) => ({ variant: k || undefined, delta: (b.get(k) ?? 0) - (a.get(k) ?? 0), after: b.get(k) ?? 0 }))
    .filter((m) => m.delta !== 0);
}

export async function deleteProduct(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (_id) {
    const { products } = await collections();
    await products.deleteOne({ _id });
    updateTag(PRODUCTS_TAG);
  }
  redirect("/admin/products");
}

// ---- Categories ------------------------------------------------------------

const categorySchema = z.object({
  name: requiredText("Name", 40),
  blurb: text("Short description", 120),
  image: z.union([z.literal(""), imageUrl]),
  active: z.boolean(),
});

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = categorySchema.safeParse({
    name: get("name"),
    blurb: get("blurb"),
    image: get("image"),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return { error: [...new Set(parsed.error.issues.map((i) => i.message))].join(" ") };
  const { image, ...rest } = parsed.data;
  const { categories } = await collections();

  if (get("id")) {
    // The slug is left alone: products and shared links point at it.
    const _id = idOf(formData);
    const res = _id && (await categories.updateOne({ _id }, { $set: { ...rest, ...(image ? { image } : {}), updatedAt: new Date() }, ...(image ? {} : { $unset: unsetFields(["image"]) }) }));
    if (!res || !res.matchedCount) return { error: "Unknown category." };
  } else {
    const slug = slugify(get("slug").replace(/^.*\/collections\//, "")) || slugify(rest.name);
    if (!slug) return { error: "Enter a URL slug using English letters or numbers, e.g. earrings." };
    if (slug.length > 60) return { error: "URL slug is too long (60 characters at most)." };
    if (await categories.findOne({ slug }, { projection: { _id: 1 } })) return { error: `Another category already uses the slug "${slug}".` };
    const last = await categories.find().sort({ position: -1 }).limit(1).next();
    const now = new Date();
    await categories.insertOne({ ...rest, slug, image: image || undefined, _id: new ObjectId(), position: (last?.position ?? 0) + 1, createdAt: now, updatedAt: now });
  }
  updateTag(CATEGORIES_TAG);
  redirect("/admin/categories");
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (_id) {
    const { categories, products } = await collections();
    const c = await categories.findOne({ _id });
    // The page explains this; checked again here in case a product was added meanwhile.
    if (c && (await products.findOne({ category: c.slug }, { projection: { _id: 1 } }))) redirect(`/admin/categories/${_id.toHexString()}`);
    await categories.deleteOne({ _id });
    updateTag(CATEGORIES_TAG);
  }
  redirect("/admin/categories");
}

/** Swaps a category with its neighbour, to change the order on the shop. */
export async function moveCategory(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return;
  const { categories } = await collections();
  const list = await categories.find().sort({ position: 1, createdAt: 1 }).toArray();
  const i = list.findIndex((c) => c._id.equals(_id));
  const j = i + (formData.get("dir") === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(list.map((c, n) => categories.updateOne({ _id: c._id }, { $set: { position: n + 1 } })));
  updateTag(CATEGORIES_TAG);
}

export async function toggleCategory(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return;
  const { categories } = await collections();
  await categories.updateOne({ _id }, [{ $set: { active: { $not: "$active" }, updatedAt: "$$NOW" } }]);
  updateTag(CATEGORIES_TAG);
}

// ---- Inventory -------------------------------------------------------------

const receiveSchema = z.object({
  unitCost: z.coerce.number().min(0, "Cost can't be negative.").max(10_000_000),
  supplier: z.string().trim().max(80),
  note: z.string().trim().max(200),
  lines: z.array(z.object({ variant: z.string(), qty: z.coerce.number().int().min(0, "Quantities can't be negative.").max(100_000) })),
});

/** Records a purchase: adds stock and updates the weighted average cost. */
export async function receiveStock(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return { error: "Unknown product." };
  const variants = formData.getAll("variant").map(String);
  const qtys = formData.getAll("qty").map(String);
  const parsed = receiveSchema.safeParse({
    unitCost: formData.get("unitCost") || "",
    supplier: formData.get("supplier") ?? "",
    note: formData.get("note") ?? "",
    lines: variants.map((variant, i) => ({ variant, qty: qtys[i] || "0" })),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { unitCost, supplier, note } = parsed.data;
  const lines = parsed.data.lines.filter((l) => l.qty > 0);
  const total = lines.reduce((n, l) => n + l.qty, 0);
  if (!total) return { error: "Enter how many pieces you received." };

  const { products } = await collections();
  const p = await products.findOne({ _id });
  if (!p) return { error: "Unknown product." };

  const onHand = Math.max(0, p.stock);
  const avg = p.costPrice != null && onHand > 0 ? (onHand * p.costPrice + total * unitCost) / (onHand + total) : unitCost;
  const moves = [];
  for (const l of lines) {
    const r = await applyDelta(_id, p, l.variant, l.qty);
    if (r == null) return { error: `Unknown option value "${l.variant}".` };
    moves.push({ productId: _id, slug: p.slug, name: p.name, variant: l.variant || undefined, delta: l.qty, after: r, reason: "purchase" as const, unitCost, note: note || undefined, by: admin.email });
  }
  await products.updateOne({ _id }, { $set: { costPrice: round2(avg), ...(supplier ? { supplier } : {}), updatedAt: new Date() } });
  await logMoves(moves);
  updateTag(PRODUCTS_TAG);
  return { error: undefined, message: `Added ${total} ${total === 1 ? "piece" : "pieces"}. Average cost is now ${formatCost(round2(avg))}.` };
}

const adjustSchema = z.object({
  variant: z.string(),
  mode: z.enum(["add", "remove", "set"]),
  qty: z.coerce.number().int().min(0).max(100_000),
  reason: z.enum(["adjustment", "damaged", "lost", "return"]),
  note: z.string().trim().max(200),
});

/** Corrects stock: a recount, damaged or lost pieces, or a customer return. */
export async function adjustStock(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return { error: "Unknown product." };
  const parsed = adjustSchema.safeParse({
    variant: formData.get("variant") ?? "",
    mode: formData.get("mode"),
    qty: formData.get("qty") || "0",
    reason: formData.get("reason"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { variant, mode, qty, reason, note } = parsed.data;

  const { products } = await collections();
  const p = await products.findOne({ _id });
  if (!p) return { error: "Unknown product." };
  const current = variant && p.variants?.length ? p.variants.find((v) => v.value === variant)?.stock : p.stock;
  if (current == null) return { error: `Unknown option value "${variant}".` };
  const delta = mode === "set" ? qty - current : mode === "add" ? qty : -qty;
  if (!delta) return { error: "That doesn't change the stock." };
  if (current + delta < 0) return { error: `Only ${current} in stock; you can't remove ${-delta}.` };

  const after = await applyDelta(_id, p, variant, delta);
  await logMoves([{ productId: _id, slug: p.slug, name: p.name, variant: variant || undefined, delta, after: after ?? undefined, reason, note: note || undefined, by: admin.email }]);
  updateTag(PRODUCTS_TAG);
  return { error: undefined, message: `Stock is now ${after}.` };
}

/** Moves stock for one option value (or the product), keeping the total in step. Returns the new count. */
async function applyDelta(_id: ObjectId, p: ProductDoc, variant: string, delta: number) {
  const { products } = await collections();
  if (variant && p.variants?.length) {
    const doc = await products.findOneAndUpdate(
      { _id, "variants.value": variant },
      { $inc: { "variants.$.stock": delta, stock: delta } },
      { returnDocument: "after", projection: { variants: 1 } },
    );
    return doc?.variants?.find((v) => v.value === variant)?.stock ?? null;
  }
  const doc = await products.findOneAndUpdate({ _id }, { $inc: { stock: delta } }, { returnDocument: "after", projection: { stock: 1 } });
  return doc?.stock ?? null;
}

// ---- Offers ----------------------------------------------------------------

const couponSchema = z
  .object({
    code: z
      .string()
      .transform(normalizeCode)
      .pipe(z.string().regex(/^[A-Z0-9_-]{3,20}$/, "Codes are 3 to 20 letters, numbers, - or _.")),
    description: z.string().trim().max(80),
    type: z.enum(["percent", "flat", "free_shipping"]),
    value: z.coerce.number().int().min(0),
    minSubtotal: z.coerce.number().int().min(0),
    maxDiscount: optionalInt(1),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: optionalInt(1),
    perCustomer: optionalInt(1),
    active: z.boolean(),
    featured: z.boolean(),
  })
  .superRefine((c, ctx) => {
    if (c.type === "percent" && (c.value < 1 || c.value > 90)) ctx.addIssue({ code: "custom", message: "A percentage must be between 1 and 90." });
    if (c.type === "flat" && c.value < 1) ctx.addIssue({ code: "custom", message: "Enter how many rupees to take off." });
    if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) ctx.addIssue({ code: "custom", message: "The end date must be after the start date." });
  });

export async function saveCoupon(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = couponSchema.safeParse({
    code: get("code"),
    description: get("description"),
    type: get("type"),
    value: get("type") === "free_shipping" ? "0" : get("value") || "0",
    minSubtotal: get("minSubtotal") || "0",
    maxDiscount: get("type") === "percent" ? get("maxDiscount") : "",
    startsAt: get("startsAt"),
    endsAt: get("endsAt"),
    usageLimit: get("usageLimit"),
    perCustomer: get("perCustomer"),
    active: formData.get("active") === "on",
    featured: formData.get("featured") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const c = parsed.data;
  const _id = idOf(formData);
  const { coupons } = await collections();
  const clash = await coupons.findOne({ code: c.code }, { projection: { _id: 1 } });
  if (clash && !clash._id.equals(_id ?? undefined)) return { error: `The code ${c.code} already exists.` };

  const optional = ["maxDiscount", "startsAt", "endsAt", "usageLimit", "perCustomer"] as const;
  const set = { ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)), updatedAt: new Date() };
  if (_id) {
    const unset = unsetFields(optional.filter((k) => c[k] === undefined));
    await coupons.updateOne({ _id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
  } else {
    await coupons.insertOne({ ...c, _id: new ObjectId(), used: 0, createdAt: new Date(), updatedAt: new Date() });
  }
  updateTag(CONTENT_TAG);
  redirect("/admin/offers");
}

export async function toggleCoupon(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return;
  const { coupons } = await collections();
  await coupons.updateOne({ _id }, [{ $set: { active: { $not: "$active" }, updatedAt: "$$NOW" } }]);
  updateTag(CONTENT_TAG);
}

export async function deleteCoupon(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (_id) {
    const { coupons } = await collections();
    await coupons.deleteOne({ _id });
    updateTag(CONTENT_TAG);
  }
  redirect("/admin/offers");
}

// ---- Storefront: banners and announcements ---------------------------------

const bannerSchema = z
  .object({
    eyebrow: z.string().trim().max(60),
    title: z.string().trim().min(2, "Add a heading.").max(80),
    subtitle: z.string().trim().max(200),
    ctaLabel: z.string().trim().max(30),
    ctaHref: link,
    image: imageUrl.refine((v) => v.length > 0, "Upload a banner image."),
    mobileImage: z.union([z.literal(""), imageUrl]),
    tone: z.enum(["dark", "light"]),
    active: z.boolean(),
    startsAt: optionalDate,
    endsAt: optionalDate,
  })
  .superRefine((b, ctx) => {
    if (b.ctaLabel && !b.ctaHref) ctx.addIssue({ code: "custom", message: "Add a link for the button." });
    if (b.startsAt && b.endsAt && b.endsAt <= b.startsAt) ctx.addIssue({ code: "custom", message: "The end date must be after the start date." });
  });

export async function saveBanner(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = bannerSchema.safeParse({
    eyebrow: get("eyebrow"),
    title: get("title"),
    subtitle: get("subtitle"),
    ctaLabel: get("ctaLabel"),
    ctaHref: get("ctaHref"),
    image: formData.getAll("image").map(String)[0] ?? "",
    mobileImage: formData.getAll("mobileImage").map(String)[0] ?? "",
    tone: get("tone") || "dark",
    active: formData.get("active") === "on",
    startsAt: get("startsAt"),
    endsAt: get("endsAt"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const b = parsed.data;
  const fields = {
    title: b.title,
    tone: b.tone,
    image: b.image,
    active: b.active,
    eyebrow: b.eyebrow || undefined,
    subtitle: b.subtitle || undefined,
    ctaLabel: b.ctaLabel || undefined,
    ctaHref: b.ctaHref || undefined,
    mobileImage: b.mobileImage || undefined,
    startsAt: b.startsAt,
    endsAt: b.endsAt,
  };
  const { banners } = await collections();
  const _id = idOf(formData);
  if (_id) {
    const set = { ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)), updatedAt: new Date() };
    const unset = unsetFields(Object.entries(fields).filter(([, v]) => v === undefined).map(([k]) => k));
    await banners.updateOne({ _id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
  } else {
    const last = await banners.find().sort({ position: -1 }).limit(1).next();
    await banners.insertOne({ ...fields, _id: new ObjectId(), position: (last?.position ?? 0) + 1, createdAt: new Date(), updatedAt: new Date() });
  }
  updateTag(CONTENT_TAG);
  redirect("/admin/storefront");
}

export async function deleteBanner(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (_id) {
    const { banners } = await collections();
    await banners.deleteOne({ _id });
    updateTag(CONTENT_TAG);
  }
  redirect("/admin/storefront");
}

/** Swaps a banner with its neighbour, to change the slide order. */
export async function moveBanner(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  const dir = formData.get("dir") === "up" ? -1 : 1;
  if (!_id) return;
  const { banners } = await collections();
  const list = await banners.find().sort({ position: 1, createdAt: 1 }).toArray();
  const i = list.findIndex((b) => b._id.equals(_id));
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(list.map((b, n) => banners.updateOne({ _id: b._id }, { $set: { position: n + 1 } })));
  updateTag(CONTENT_TAG);
}

export async function toggleBanner(formData: FormData) {
  await requireAdmin();
  const _id = idOf(formData);
  if (!_id) return;
  const { banners } = await collections();
  await banners.updateOne({ _id }, [{ $set: { active: { $not: "$active" }, updatedAt: "$$NOW" } }]);
  updateTag(CONTENT_TAG);
}

export async function saveAnnouncements(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const list = lines(String(formData.get("announcements") ?? ""));
  if (list.length > 8) return { error: "Up to 8 messages." };
  const long = list.find((m) => m.length > 90);
  if (long) return { error: `Keep each message under 90 characters: "${long.slice(0, 40)}…"` };
  const { settings } = await collections();
  await settings.updateOne({ _id: "site" }, { $set: { announcements: list, updatedAt: new Date() } }, { upsert: true });
  updateTag(CONTENT_TAG);
  return { error: undefined, message: list.length ? "Saved." : "Saved. The default messages will show." };
}

// ---- Orders ----------------------------------------------------------------

const rupees = (label: string) => wholeNumber(label, 1_000_000);
const newOrderSchema = z
  .object({
    token: z.uuid(),
    channel: z.enum(["store", "phone"]),
    payment: z.enum(["cash", "manual", "card", "later"], "Choose how it was paid."),
    items: z
      .array(z.object({ slug: z.string().min(1).max(120), optionValue: z.string().max(40).optional(), qty: z.number().int().min(1).max(100) }))
      .min(1, "Add at least one product.")
      .max(50),
    discount: rupees("Discount"),
    shipping: rupees("Shipping"),
    name: text("Name", 80),
    phone: z.union([z.literal(""), indianMobile], "Enter a valid 10-digit mobile number."),
    line1: text("Address", 160),
    line2: text("Landmark", 160),
    city: text("City", 60),
    state: text("State", 60),
    pincode: z.string().trim(),
    note: text("Note", 200),
  })
  .superRefine((o, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (o.channel === "store") {
      if (o.payment === "later") fail("Choose how it was paid.");
      return;
    }
    if (o.name.length < 2) fail("Enter the customer's name.");
    if (!o.phone) fail("Enter the customer's mobile number.");
    if (o.line1.length < 5 || o.city.length < 2 || o.state.length < 2) fail("Enter the full delivery address.");
    if (!/^[1-9]\d{5}$/.test(o.pincode)) fail("Enter a valid 6-digit PIN code.");
  });

/** Records a store sale or a phone/WhatsApp order. Takes the same stock as the website. */
export async function createOrder(formData: FormData): Promise<{ error: string } | { id: string }> {
  const admin = await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "");
  let items: unknown;
  try {
    items = JSON.parse(get("items"));
  } catch {
    return { error: "Add at least one product." };
  }
  const fields = ["token", "channel", "payment", "name", "line1", "line2", "city", "state", "pincode", "note"] as const;
  const parsed = newOrderSchema.safeParse({
    ...Object.fromEntries(fields.map((k) => [k, get(k)])),
    phone: get("phone").trim(),
    items,
    discount: get("discount") || "0",
    shipping: get("shipping") || "0",
  });
  if (!parsed.success) return { error: [...new Set(parsed.error.issues.map((i) => i.message))].join(" ") };
  const d = parsed.data;
  const store = d.channel === "store";
  const { orders } = await collections();

  // The same form sent twice (double click, retry) returns the order already made.
  // The id comes from the form's token, so the database itself refuses a duplicate.
  const _id = new ObjectId(createHash("sha256").update(d.token).digest("hex").slice(0, 24));
  if (await orders.findOne({ _id }, { projection: { _id: 1 } })) return { id: _id.toHexString() };

  const paymentMethod = d.payment === "later" ? "manual" : d.payment;
  let quote;
  try {
    quote = await quoteCart(d.items, paymentMethod, { includeHidden: true });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    throw err;
  }
  if (d.discount > quote.subtotal) return { error: "The discount is more than the items cost." };
  const shipping = store ? 0 : d.shipping;
  const now = new Date();
  const order: OrderDoc = {
    ...quote,
    _id,
    publicId: d.token,
    number: await nextOrderNumber(),
    discount: d.discount,
    shipping,
    total: quote.subtotal - d.discount + shipping,
    channel: d.channel,
    createdBy: admin.email,
    note: d.note || undefined,
    customer: { name: d.name || "Walk-in customer", email: "", phone: d.phone },
    address: store ? undefined : { line1: d.line1, line2: d.line2 || undefined, city: d.city, state: d.state, pincode: d.pincode },
    paymentMethod,
    // A store customer leaves with the piece; a phone order still has to be shipped.
    status: store ? "delivered" : d.payment === "later" ? "pending_payment" : "paid",
    stockCommitted: false,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await orders.insertOne(order);
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000 && (await orders.findOne({ _id }, { projection: { _id: 1 } }))) return { id: _id.toHexString() };
    throw err;
  }
  await reserveOrderStock(order);
  updateTag(PRODUCTS_TAG);
  return { id: _id.toHexString() };
}

const orderUpdateSchema = z.object({
  id: z.string().refine((v) => ObjectId.isValid(v)),
  status: z.enum(["pending_payment", "paid", "confirmed", "shipped", "delivered", "cancelled"]),
  carrier: z.string().trim().max(40),
  trackingNumber: z.string().trim().max(60),
});

export async function updateOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = orderUpdateSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    carrier: formData.get("carrier") ?? "",
    trackingNumber: formData.get("trackingNumber") ?? "",
  });
  if (!parsed.success) return { error: "Invalid update." };
  const { id, status, carrier, trackingNumber } = parsed.data;
  const { orders } = await collections();
  const _id = new ObjectId(id);

  const before = await orders.findOneAndUpdate(
    { _id },
    {
      $set: {
        status: status as OrderStatus,
        tracking: { carrier: carrier || undefined, number: trackingNumber || undefined },
        updatedAt: new Date(),
      },
    },
  );
  if (!before) return { error: "Order not found." };

  // Cancelling an order whose stock was taken puts the stock back, once.
  if (status === "cancelled" && before.status !== "cancelled" && before.stockCommitted) {
    if (await releaseStock(before, admin.email)) updateTag(PRODUCTS_TAG);
  }
  refresh(); // show the new status, not "awaiting payment"
  return { error: undefined };
}

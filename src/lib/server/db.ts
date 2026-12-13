import "server-only";
import { GridFSBucket, MongoClient, type Db, type ObjectId } from "mongodb";
import type { AdminProduct } from "@/lib/products";

declare global {
  var _jorzzMongo: Promise<MongoClient> | undefined;
  var _jorzzIndexes: Promise<unknown> | undefined;
}

function getClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local.");
  // Reuse one client across hot reloads and route invocations.
  // ignoreUndefined: optional fields left undefined are omitted, never stored as null.
  if (!globalThis._jorzzMongo) {
    globalThis._jorzzMongo = new MongoClient(uri, { maxPoolSize: 10, ignoreUndefined: true }).connect().catch((err) => {
      globalThis._jorzzMongo = undefined; // allow a retry on the next request
      throw err;
    });
  }
  return globalThis._jorzzMongo;
}

export async function getDb(): Promise<Db> {
  const db = (await getClient()).db(process.env.MONGODB_DB || "jorzz_aura");
  globalThis._jorzzIndexes ??= ensureIndexes(db);
  return db;
}

// Indexes for the admin's newer collections, created once per server start so
// a deployment never depends on someone re-running the seed script. Existing
// indexes are left as they are.
async function ensureIndexes(db: Db) {
  try {
    await Promise.all([
      db.collection("categories").createIndex({ slug: 1 }, { unique: true }),
      db.collection("coupons").createIndex({ code: 1 }, { unique: true }),
      db.collection("banners").createIndex({ active: 1, position: 1 }),
      db.collection("stock_moves").createIndex({ productId: 1, createdAt: -1 }),
      db.collection("stock_moves").createIndex({ createdAt: -1 }),
      db.collection("stock_moves").createIndex({ reason: 1, createdAt: -1 }),
      db.collection("orders").createIndex({ "coupon.code": 1, "customer.phone": 1 }, { sparse: true }),
    ]);
  } catch (err) {
    globalThis._jorzzIndexes = undefined; // try again on the next request
    console.error("Creating indexes failed", err);
  }
}

// ---- Document shapes -------------------------------------------------------

export type ProductDoc = Omit<AdminProduct, "id"> & {
  _id: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type CategoryDoc = {
  _id: ObjectId;
  /** Used in URLs and stored on products, so it never changes. */
  slug: string;
  name: string;
  blurb: string;
  image?: string;
  position: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type OrderStatus =
  | "pending_payment" // placed, waiting for payment (Razorpay, or collected by hand)
  | "paid" // prepaid, payment verified
  | "confirmed" // cash on delivery, placed
  | "shipped"
  | "delivered"
  | "cancelled";

export type OrderItem = {
  slug: string;
  name: string;
  price: number;
  qty: number;
  optionName?: string;
  optionValue?: string;
  /** Your cost per piece when the order was placed, for profit reports. */
  cost?: number;
};

export type OrderDoc = {
  _id: ObjectId;
  publicId: string; // unguessable id used in customer-facing URLs
  number: string; // human order number, e.g. JA1001
  items: OrderItem[];
  subtotal: number;
  /** Coupon discount, taken off the subtotal. */
  discount?: number;
  coupon?: { code: string; type: CouponType; value: number };
  shipping: number;
  codFee: number;
  total: number;
  /** Where it was sold. Missing on website orders. */
  channel?: "store" | "phone";
  /** Admin who recorded a store sale or phone order. */
  createdBy?: string;
  /** Private note. */
  note?: string;
  /** Email and phone are empty when a store customer didn't give them. */
  customer: { name: string; email: string; phone: string };
  /** Missing for store sales. */
  address?: { line1: string; line2?: string; city: string; state: string; pincode: string };
  /** "manual": you collect payment yourself, e.g. by Google Pay. */
  paymentMethod: "razorpay" | "cod" | "manual" | "cash" | "card";
  status: OrderStatus;
  razorpay?: { orderId: string; paymentId?: string };
  tracking?: { carrier?: string; number?: string };
  stockCommitted: boolean;
  stockIssue?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminDoc = {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  failedLogins: number;
  lockedUntil?: Date;
  createdAt: Date;
};

export type CouponType = "percent" | "flat" | "free_shipping";

export type CouponDoc = {
  _id: ObjectId;
  /** Upper case, what shoppers type. */
  code: string;
  /** Shown to shoppers, e.g. "10% off your first order". */
  description: string;
  type: CouponType;
  /** Percent (1-90) or rupees off; unused for free shipping. */
  value: number;
  minSubtotal: number;
  /** Cap on a percent discount, in rupees. */
  maxDiscount?: number;
  startsAt?: Date;
  endsAt?: Date;
  /** Total redemptions allowed. */
  usageLimit?: number;
  /** Redemptions per customer (matched on phone number). */
  perCustomer?: number;
  used: number;
  active: boolean;
  /** Advertise in the announcement bar. */
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type BannerDoc = {
  _id: ObjectId;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  image: string;
  /** Portrait crop for phones; falls back to `image`. */
  mobileImage?: string;
  /** Text colour over the image. */
  tone: "dark" | "light";
  position: number;
  active: boolean;
  startsAt?: Date;
  endsAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type StockReason = "initial" | "purchase" | "adjustment" | "damaged" | "lost" | "return" | "sale" | "cancel";

/** One change to stock. Every change is logged so the numbers can be audited. */
export type StockMoveDoc = {
  _id: ObjectId;
  productId: ObjectId;
  slug: string;
  name: string;
  variant?: string;
  /** Positive adds stock, negative removes it. */
  delta: number;
  /** Stock of the product (or variant) after the change, when known. */
  after?: number;
  reason: StockReason;
  /** Cost per piece on purchases. */
  unitCost?: number;
  note?: string;
  orderNumber?: string;
  by?: string;
  createdAt: Date;
};

export type SettingsDoc = {
  _id: "site";
  announcements: string[];
  updatedAt: Date;
};

export async function collections() {
  const db = await getDb();
  return {
    products: db.collection<ProductDoc>("products"),
    categories: db.collection<CategoryDoc>("categories"),
    orders: db.collection<OrderDoc>("orders"),
    admins: db.collection<AdminDoc>("admins"),
    counters: db.collection<{ _id: string; seq: number }>("counters"),
    coupons: db.collection<CouponDoc>("coupons"),
    banners: db.collection<BannerDoc>("banners"),
    stockMoves: db.collection<StockMoveDoc>("stock_moves"),
    settings: db.collection<SettingsDoc>("settings"),
  };
}

/** Uploaded images live in GridFS, in the same database as everything else. */
export async function mediaBucket() {
  return new GridFSBucket(await getDb(), { bucketName: "media" });
}

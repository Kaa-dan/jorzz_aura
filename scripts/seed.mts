// Creates indexes and loads the seed catalogue (skips products that already exist).
//   npm run db:seed
import { MongoClient } from "mongodb";
import { seedCategories, seedProducts } from "../src/lib/products.ts";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set (see .env.example)");
const client = await new MongoClient(uri).connect();
const db = client.db(process.env.MONGODB_DB || "jorzz_aura");

await db.collection("products").createIndex({ slug: 1 }, { unique: true });
await db.collection("products").createIndex({ active: 1, createdAt: 1 });
await db.collection("orders").createIndex({ publicId: 1 }, { unique: true });
await db.collection("orders").createIndex({ number: 1 }, { unique: true });
await db.collection("orders").createIndex({ "razorpay.orderId": 1 }, { sparse: true });
await db.collection("orders").createIndex({ status: 1, createdAt: -1 });
await db.collection("orders").createIndex({ createdAt: -1 });
await db.collection("admins").createIndex({ email: 1 }, { unique: true });
await db.collection("coupons").createIndex({ code: 1 }, { unique: true });
await db.collection("banners").createIndex({ active: 1, position: 1 });
await db.collection("stock_moves").createIndex({ productId: 1, createdAt: -1 });
await db.collection("stock_moves").createIndex({ createdAt: -1 });
await db.collection("stock_moves").createIndex({ reason: 1, createdAt: -1 });
await db.collection("orders").createIndex({ "coupon.code": 1, "customer.phone": 1 }, { sparse: true });

await db.collection("categories").createIndex({ slug: 1 }, { unique: true });
for (const [i, c] of seedCategories.entries()) {
  const now = new Date();
  await db.collection("categories").updateOne(
    { slug: c.slug },
    { $setOnInsert: { ...c, position: i + 1, active: true, createdAt: now, updatedAt: now } },
    { upsert: true },
  );
}

let inserted = 0;
for (const [i, p] of seedProducts.entries()) {
  const now = new Date(Date.now() + i); // keeps seed order stable
  const res = await db.collection("products").updateOne(
    { slug: p.slug },
    { $setOnInsert: { ...p, stock: 25, active: true, createdAt: now, updatedAt: now } },
    { upsert: true },
  );
  if (res.upsertedCount) inserted++;
}
console.log(`Indexes ready. Inserted ${inserted} new products (${seedProducts.length - inserted} already existed).`);
await client.close();

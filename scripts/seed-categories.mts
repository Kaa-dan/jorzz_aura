// Adds a category record for each starter category that existing products use.
// Safe to re-run: categories that already exist are left alone.
//   npm run db:categories
import { MongoClient } from "mongodb";
import { seedCategories } from "../src/lib/products.ts";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set (see .env.example)");
const client = await new MongoClient(uri).connect();
const db = client.db(process.env.MONGODB_DB || "jorzz_aura");

await db.collection("categories").createIndex({ slug: 1 }, { unique: true });
const used = new Set(await db.collection("products").distinct("category"));
for (const [i, c] of seedCategories.entries()) {
  if (!used.has(c.slug)) continue;
  const now = new Date();
  const res = await db.collection("categories").updateOne(
    { slug: c.slug },
    { $setOnInsert: { ...c, position: i + 1, active: true, createdAt: now, updatedAt: now } },
    { upsert: true },
  );
  console.log(`${c.name}: ${res.upsertedCount ? "added" : "already there"}`);
}
await client.close();

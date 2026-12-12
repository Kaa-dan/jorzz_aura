// Creates an admin user, or resets the password of an existing one.
//   npm run admin:create -- you@example.com 'a-long-password'
import { MongoClient } from "mongodb";
import { hashPassword } from "../src/lib/password.ts";

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error("Usage: npm run admin:create -- <email> <password>");
  process.exit(1);
}
if (password.length < 12) {
  console.error("Use a password of at least 12 characters.");
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set (see .env.example)");
const client = await new MongoClient(uri).connect();
const admins = client.db(process.env.MONGODB_DB || "jorzz_aura").collection("admins");
await admins.createIndex({ email: 1 }, { unique: true });
await admins.updateOne(
  { email: email.trim().toLowerCase() },
  {
    $set: { passwordHash: await hashPassword(password), failedLogins: 0 },
    $unset: { lockedUntil: "" },
    $setOnInsert: { createdAt: new Date() },
  },
  { upsert: true },
);
console.log(`Admin ${email} is ready.`);
await client.close();

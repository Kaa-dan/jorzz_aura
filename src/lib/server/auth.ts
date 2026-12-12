import "server-only";
import { ObjectId } from "mongodb";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminHost, SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { collections } from "./db";

/** Admin routes only render on the admin subdomain, even if the proxy is bypassed. */
export async function assertAdminHost() {
  const host = ((await headers()).get("host") ?? "").toLowerCase();
  if (host !== adminHost()) notFound();
}

/** Returns the signed-in admin or null. Checks the token and that the admin still exists. */
export async function getAdmin() {
  await assertAdminHost();
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session || !ObjectId.isValid(session.id)) return null;
  const { admins } = await collections();
  const admin = await admins.findOne({ _id: new ObjectId(session.id) }, { projection: { email: 1 } });
  return admin ? { id: session.id, email: admin.email } : null;
}

/** Call at the top of every admin page and every admin Server Action. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

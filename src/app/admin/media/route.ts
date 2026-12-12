import { getAdmin } from "@/lib/server/auth";
import { saveImage } from "@/lib/server/media";

/** Image upload for the admin panel. Returns { url } or { error }. */
export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No image received." }, { status: 400 });
  try {
    return Response.json({ url: await saveImage(file, admin.email) });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Upload failed." }, { status: 400 });
  }
}

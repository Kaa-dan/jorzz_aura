import { openImage } from "@/lib/server/media";

// Public, immutable image URLs: a new upload always gets a new id.
export async function GET(_req: Request, { params }: RouteContext<"/media/[file]">) {
  const img = await openImage((await params).file);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(img.body, {
    headers: {
      "Content-Type": img.type,
      "Content-Length": String(img.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      // Keeps the image in Netlify's cache across deploys. Safe because a URL's content never changes.
      "Netlify-Cache-ID": "media",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

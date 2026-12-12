import "server-only";
import { Readable } from "node:stream";
import { ObjectId } from "mongodb";
import { mediaBucket } from "./db";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const types: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/avif": "avif" };

/** Stores an image and returns its public URL, e.g. /media/66f0…c1.webp */
export async function saveImage(file: File, uploadedBy: string) {
  const ext = types[file.type];
  if (!ext) throw new Error("Upload a JPG, PNG, WebP or AVIF image.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Images must be under 5 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!looksLikeImage(bytes, ext)) throw new Error("That file isn't a valid image.");

  const bucket = await mediaBucket();
  const id = new ObjectId();
  await new Promise<void>((resolve, reject) => {
    const up = bucket.openUploadStreamWithId(id, `${id.toHexString()}.${ext}`, {
      metadata: { contentType: file.type, originalName: file.name.slice(0, 120), uploadedBy },
    });
    up.on("finish", () => resolve()).on("error", reject);
    up.end(bytes);
  });
  return `/media/${id.toHexString()}.${ext}`;
}

/** Opens a stored image for streaming, or null if it doesn't exist. */
export async function openImage(file: string) {
  const m = /^([0-9a-f]{24})\.(webp|jpg|png|avif)$/.exec(file);
  if (!m) return null;
  const bucket = await mediaBucket();
  const [doc] = await bucket.find({ _id: new ObjectId(m[1]) }).limit(1).toArray();
  if (!doc) return null;
  const stream = bucket.openDownloadStream(doc._id);
  return {
    body: Readable.toWeb(stream) as ReadableStream<Uint8Array>,
    type: String(doc.metadata?.contentType ?? "application/octet-stream"),
    length: doc.length,
  };
}

// Check the magic bytes so only real images are stored, whatever the browser claims.
function looksLikeImage(b: Buffer, ext: string) {
  if (ext === "jpg") return b[0] === 0xff && b[1] === 0xd8;
  if (ext === "png") return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (ext === "webp") return b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
  if (ext === "avif") return b.toString("ascii", 4, 8) === "ftyp";
  return false;
}

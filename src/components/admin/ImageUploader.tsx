"use client";

import { useEffect, useRef, useState } from "react";

const MAX_EDGE = 2000;

/** Re-encodes a photo to WebP (JPEG where WebP isn't available), at most 2000px on the long edge. */
async function shrink(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`Couldn't read ${file.name}. Use a JPG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  let blob = await encode("image/webp", 0.86);
  if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", 0.88);
  if (!blob) throw new Error(`Couldn't process ${file.name}.`);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type });
}

async function upload(file: File) {
  const fd = new FormData();
  fd.append("file", await shrink(file));
  const res = await fetch("/admin/media", { method: "POST", body: fd });
  const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "Upload failed. Please try again.");
  return json.url;
}

/**
 * Upload, reorder and remove photos. The chosen URLs are submitted with the
 * surrounding form as hidden inputs named `name`, main photo first.
 */
export function ImageUploader({
  name,
  initial = [],
  max = 12,
  aspect = "aspect-[4/5]",
  hint,
  onBusyChange,
}: {
  name: string;
  initial?: string[];
  max?: number;
  aspect?: string;
  hint?: string;
  /** Told when uploads start and finish, so the form can wait for them. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const [urls, setUrls] = useState(initial);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const room = max - urls.length - pending;
  const busy = pending > 0;
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  async function add(files: File[]) {
    setError(null);
    const list = files.filter((f) => f.type.startsWith("image/")).slice(0, Math.max(0, room));
    if (!list.length) {
      setError(room <= 0 ? `You can add up to ${max} ${max === 1 ? "image" : "images"}.` : "Choose an image file.");
      return;
    }
    setPending((n) => n + list.length);
    await Promise.all(
      list.map(async (f) => {
        try {
          const url = await upload(f);
          setUrls((u) => (max === 1 ? [url] : [...u, url]));
        } catch (e) {
          setError(e instanceof Error ? e.message : "Upload failed.");
        } finally {
          setPending((n) => n - 1);
        }
      }),
    );
  }

  const move = (i: number, to: number) =>
    setUrls((u) => {
      const next = [...u];
      const [x] = next.splice(i, 1);
      next.splice(to, 0, x);
      return next;
    });

  const btn = "flex h-8 w-8 items-center justify-center bg-ivory/95 text-sm shadow-sm hover:bg-ink hover:text-ivory disabled:opacity-30";

  return (
    <div>
      {urls.map((u) => (
        <input key={u} type="hidden" name={name} value={u} />
      ))}
      <ul className={`grid gap-3 ${max === 1 ? "grid-cols-1 sm:max-w-md" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
        {urls.map((u, i) => (
          <li key={u} className={`group relative ${aspect} overflow-hidden border border-line bg-cream`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary upload */}
            <img src={u} alt="" className="h-full w-full object-cover" />
            {max > 1 && i === 0 && <span className="absolute left-2 top-2 bg-ink px-2 py-0.5 text-[0.62rem] uppercase tracking-[0.12em] text-ivory">Main</span>}
            <div className="absolute inset-x-2 bottom-2 flex justify-between gap-1">
              {max > 1 ? (
                <div className="flex gap-1">
                  <button type="button" className={btn} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier">←</button>
                  <button type="button" className={btn} onClick={() => move(i, i + 1)} disabled={i === urls.length - 1} aria-label="Move later">→</button>
                  {i > 0 && (
                    <button type="button" className={`${btn} w-auto px-2 text-[0.62rem] uppercase tracking-[0.1em]`} onClick={() => move(i, 0)}>
                      Main
                    </button>
                  )}
                </div>
              ) : (
                <span />
              )}
              <button type="button" className={btn} onClick={() => setUrls((x) => x.filter((v) => v !== u))} aria-label="Remove image">✕</button>
            </div>
          </li>
        ))}
        {Array.from({ length: pending }, (_, i) => (
          <li key={`p${i}`} className={`flex ${aspect} items-center justify-center border border-dashed border-line bg-cream/50`}>
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-gold-dark" aria-label="Uploading" />
          </li>
        ))}
        {room > 0 && (
          <li>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void add([...e.dataTransfer.files]);
              }}
              className={`flex ${aspect} cursor-pointer flex-col items-center justify-center gap-2 border border-dashed p-4 text-center text-xs text-muted transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${over ? "border-ink bg-cream" : "border-sand hover:border-ink"}`}
            >
              <span className="text-2xl leading-none text-ink">+</span>
              <span className="uppercase tracking-[0.12em] text-ink">{urls.length ? "Add" : "Upload"}</span>
              <span>or drop {max === 1 ? "an image" : "photos"} here</span>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
                multiple={max > 1}
                className="sr-only"
                onChange={(e) => {
                  void add([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        )}
      </ul>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

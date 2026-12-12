"use client";

import { useState, type ComponentType } from "react";
import type { ProductArtInfo } from "@/lib/products";
import type { StudioProps } from "./TryOnStudio";
import { useTryOnAsset } from "./use-tryon-asset";

type Props = {
  slug: string;
  name: string;
  price: number;
  art: ProductArtInfo;
  option?: { name: string; values: string[] };
};

let studioModule: Promise<ComponentType<StudioProps>> | null = null;
// The studio (and MediaPipe with it) is fetched on first click only.
const loadStudio = () => (studioModule ??= import("./TryOnStudio").then((m) => m.TryOnStudio));

export function TryOnButton({ slug, name, price, art, option }: Props) {
  const asset = useTryOnAsset(slug);
  const [Studio, setStudio] = useState<ComponentType<StudioProps> | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!asset) return null;

  const start = async () => {
    if (!Studio) {
      setLoading(true);
      try {
        const C = await loadStudio();
        setStudio(() => C);
      } catch {
        studioModule = null;
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline mt-3 w-full"
        onClick={start}
        onPointerEnter={() => void loadStudio().catch(() => (studioModule = null))}
        aria-haspopup="dialog"
        disabled={loading}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
          <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
          <circle cx="12" cy="13" r="3.6" />
        </svg>
        {loading ? "Opening…" : "Try it on"}
      </button>
      {open && Studio && (
        <Studio asset={asset} slug={slug} name={name} price={price} art={art} option={option} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

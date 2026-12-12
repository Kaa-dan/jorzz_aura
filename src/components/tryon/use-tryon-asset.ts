"use client";

import { useSyncExternalStore } from "react";
import type { TryOnAsset } from "@/lib/tryon";
import { tryOnAssets } from "@/lib/tryon-assets";

/*
 * Development only: assets can be injected without touching the generated
 * tryon-assets.ts, by putting a JSON Record<slug, TryOnAsset> in
 * localStorage["jorzz:tryon-dev-assets"] (src may be a data: URL). The whole
 * branch is dropped from production builds.
 */
const DEV_KEY = "jorzz:tryon-dev-assets";
let cachedRaw: string | null = null;
let cachedParsed: Record<string, TryOnAsset> = {};

function devAssets(): Record<string, TryOnAsset> {
  const raw = window.localStorage.getItem(DEV_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedParsed = raw ? JSON.parse(raw) : {};
    } catch {
      cachedParsed = {};
    }
  }
  return cachedParsed;
}

const noop = () => () => {};

export function useTryOnAsset(slug: string): TryOnAsset | undefined {
  const real = tryOnAssets[slug];
  const dev = useSyncExternalStore(
    noop,
    () => (process.env.NODE_ENV !== "production" ? devAssets()[slug] : undefined),
    () => undefined,
  );
  return dev ?? real;
}

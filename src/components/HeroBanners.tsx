"use client";

import { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { HeroBanner } from "@/lib/server/content";
import { Icon } from "./Icon";

/** Phones get the portrait crop, larger screens the wide one. A <picture> downloads only the one it shows. */
function BannerImage({ banner, first }: { banner: HeroBanner; first: boolean }) {
  const common = { alt: "", fill: true, sizes: "100vw", loading: first ? "eager" : "lazy", fetchPriority: first ? "high" : undefined } as const;
  const { props: wide } = getImageProps({ ...common, src: banner.image });
  const { props: phone } = getImageProps({ ...common, src: banner.mobileImage ?? banner.image });
  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={wide.srcSet} sizes="100vw" />
      <img {...phone} alt="" className="object-cover" />
    </picture>
  );
}

/** Home page slides managed in the admin (Storefront → Banners). Swipe on touch, arrows and dots elsewhere. */
export function HeroBanners({ banners }: { banners: HeroBanner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const many = banners.length > 1;

  const go = (n: number) => {
    const el = track.current;
    if (!el) return;
    const next = (n + banners.length) % banners.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (!many || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => go(i + 1), 6500);
    return () => clearInterval(t);
  });

  return (
    <section
      className="relative isolate overflow-hidden bg-cream"
      aria-roledescription="carousel"
      aria-label="Featured"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div
        ref={track}
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {banners.map((b, n) => {
          const light = b.tone === "light";
          return (
            <div
              key={b.id}
              className="relative aspect-[4/5] w-full shrink-0 snap-center sm:aspect-[2/1] lg:aspect-auto lg:h-[min(calc(100svh-7.25rem),860px)] lg:min-h-[560px]"
              role="group"
              aria-roledescription="slide"
              aria-label={`${n + 1} of ${banners.length}`}
              aria-hidden={many && n !== i}
            >
              <BannerImage banner={b} first={n === 0} />
              {/* Keeps the text readable on any photo */}
              <div
                className={`absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r ${
                  light ? "from-ink/70 via-ink/25 to-transparent" : "from-ivory/85 via-ivory/30 to-transparent"
                }`}
              />
              <div className="absolute inset-0 flex items-end sm:items-center">
                <div className="mx-auto w-full max-w-[90rem] px-5 pb-14 sm:px-8 sm:pb-0">
                  <div className={`max-w-xl ${light ? "text-ivory" : "text-ink"}`}>
                    {b.eyebrow && <p className={`eyebrow ${light ? "!text-ivory/85" : ""}`}>{b.eyebrow}</p>}
                    <h2 className="mt-3 font-serif text-[2.6rem] font-normal leading-[1] sm:text-6xl lg:mt-4 lg:text-[5rem]">{b.title}</h2>
                    {b.subtitle && <p className={`mt-4 max-w-md text-base leading-relaxed sm:text-lg ${light ? "text-ivory/85" : "text-ink/75"}`}>{b.subtitle}</p>}
                    {b.ctaLabel && b.ctaHref && (
                      <Link href={b.ctaHref} className={`btn mt-7 max-sm:w-full ${light ? "btn-light" : "btn-dark"}`} tabIndex={many && n !== i ? -1 : undefined}>
                        {b.ctaLabel}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {many && (
        <>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1 sm:bottom-6">
            {banners.map((b, n) => (
              <button key={b.id} type="button" onClick={() => go(n)} className="flex h-6 items-center px-1" aria-label={`Show slide ${n + 1}`} aria-current={n === i}>
                <span className={`block h-1.5 rounded-full transition-all duration-500 ${n === i ? "w-7 bg-ink" : "w-1.5 bg-ink/35"}`} />
              </button>
            ))}
          </div>
          <div className="absolute bottom-4 right-5 hidden gap-2 sm:bottom-6 sm:right-8 sm:flex">
            {(["arrow-left", "arrow"] as const).map((icon, k) => (
              <button
                key={icon}
                type="button"
                onClick={() => go(i + (k ? 1 : -1))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-ivory/90 shadow-sm transition-colors hover:bg-ink hover:text-ivory"
                aria-label={k ? "Next slide" : "Previous slide"}
              >
                <Icon name={icon} className="h-4 w-4" />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

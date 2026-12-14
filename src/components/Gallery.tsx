"use client";

import { useRef, useState } from "react";

/**
 * Product gallery. Desktop: thumbnails beside a main image that zooms under
 * the cursor. Mobile: swipeable slides with dots. `thumbs` are small versions
 * of `slides`, in the same order.
 */
export function Gallery({ slides, thumbs, label }: { slides: React.ReactNode[]; thumbs: React.ReactNode[]; label: string }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const track = useRef<HTMLDivElement>(null);

  // Slides are full width on phones and peek at the next one on tablets
  const step = () => {
    const el = track.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + parseFloat(getComputedStyle(el!).columnGap || "0") : 1;
  };
  const onScroll = () => {
    const el = track.current;
    if (el) setI(Math.min(slides.length - 1, Math.round(el.scrollLeft / step())));
  };

  return (
    <div>
      {/* Mobile slider */}
      <div className="relative -mx-5 sm:-mx-8 lg:hidden">
        <div ref={track} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain sm:scroll-px-8 sm:gap-3 sm:px-8" aria-label={`${label} images`}>
          {slides.map((s, n) => (
            <div key={n} className="relative aspect-[4/5] w-full shrink-0 snap-center bg-cream sm:w-[58%] sm:snap-start md:w-[48%]">
              {s}
            </div>
          ))}
        </div>
        {slides.length > 1 && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {slides.map((_, n) => (
              <button
                key={n}
                type="button"
                aria-label={`Show image ${n + 1}`}
                onClick={() => track.current?.scrollTo({ left: n * step(), behavior: "smooth" })}
                className="flex h-6 items-center"
              >
                <span className={`block h-1.5 rounded-full transition-all duration-500 ${i === n ? "w-6 bg-ink" : "w-1.5 bg-ink/30"}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop */}
      <div className="hidden gap-4 lg:grid lg:grid-cols-[5rem_1fr]">
        <ul className="space-y-3">
          {thumbs.map((t, n) => (
            <li key={n}>
              <button
                type="button"
                onClick={() => setI(n)}
                onMouseEnter={() => setI(n)}
                className={`relative block aspect-[4/5] w-full overflow-hidden bg-cream transition-opacity ${i === n ? "opacity-100 ring-1 ring-ink ring-offset-2 ring-offset-ivory" : "opacity-60 hover:opacity-100"}`}
                aria-label={`Show image ${n + 1}`}
                aria-current={i === n}
              >
                {t}
              </button>
            </li>
          ))}
        </ul>
        <div
          className="relative aspect-[4/5] cursor-zoom-in overflow-hidden bg-cream"
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
        >
          {slides.map((s, n) => (
            <div
              key={n}
              className={`absolute inset-0 transition-[opacity,transform] duration-500 ease-[var(--ease-lux)] ${i === n ? "opacity-100" : "opacity-0"}`}
              style={i === n && zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%`, transitionProperty: "opacity" } : undefined}
              aria-hidden={i !== n}
            >
              {s}
            </div>
          ))}
          <span className="pointer-events-none absolute bottom-4 right-4 hidden bg-ivory/80 pointer-fine:block px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.18em] text-muted">
            Hover to zoom
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/** Scroll-snap row with arrow buttons. Children must be <li> items. */
export function Carousel({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [children]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const arrow =
    "absolute top-[38%] z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/95 shadow-[0_6px_20px_-8px_rgba(42,35,32,0.4)] transition-opacity duration-300 hover:bg-ink hover:text-ivory disabled:pointer-events-none disabled:opacity-0 lg:flex";

  return (
    <div className="relative">
      <button type="button" className={`${arrow} -left-5`} onClick={() => go(-1)} disabled={edges.start} aria-label={`Previous ${label}`}>
        <Icon name="arrow-left" className="h-4 w-4" />
      </button>
      <ul ref={ref} className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:gap-6 sm:px-8" aria-label={label}>
        {children}
      </ul>
      <button type="button" className={`${arrow} -right-5`} onClick={() => go(1)} disabled={edges.end} aria-label={`Next ${label}`}>
        <Icon name="arrow" className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Text tabs that swap between several carousels. */
export function TabbedCarousel({ tabs }: { tabs: { label: string; content: React.ReactNode }[] }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div role="tablist" aria-label="Product edits" className="mb-8 flex justify-center gap-6 sm:gap-10">
        {tabs.map((t, n) => (
          <button
            key={t.label}
            role="tab"
            id={`tab-${n}`}
            aria-selected={i === n}
            aria-controls={`panel-${n}`}
            onClick={() => setI(n)}
            className={`pb-1 font-serif text-xl transition-colors sm:text-2xl ${i === n ? "link-u link-u-on text-ink" : "link-u text-muted hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, n) => (
        <div key={t.label} role="tabpanel" id={`panel-${n}`} aria-labelledby={`tab-${n}`} hidden={i !== n}>
          {i === n && <Carousel label={t.label}>{t.content}</Carousel>}
        </div>
      ))}
    </div>
  );
}

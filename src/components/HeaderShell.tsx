"use client";

import { useEffect, useState } from "react";

/** Sticky header bar that tightens and gains a hairline shadow once scrolled. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 border-b bg-ivory/95 backdrop-blur-md transition-[height,box-shadow,border-color] duration-500 ${
        scrolled ? "h-16 border-line shadow-[0_8px_30px_-18px_rgba(42,35,32,0.35)]" : "h-[4.5rem] border-transparent sm:h-20"
      }`}
    >
      {children}
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";

/** Slim bar that cycles through short brand messages. */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 4500);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <div className="relative h-9 overflow-hidden bg-ink text-ivory" role="region" aria-label="Announcements">
      {messages.map((m, n) => (
        <p
          key={m}
          aria-hidden={n !== i}
          className={`absolute inset-0 flex items-center justify-center px-4 text-center text-[0.68rem] uppercase tracking-[0.22em] transition-all duration-700 ${
            n === i ? "translate-y-0 opacity-100" : n === (i + messages.length - 1) % messages.length ? "-translate-y-3 opacity-0" : "translate-y-3 opacity-0"
          }`}
        >
          {m}
        </p>
      ))}
    </div>
  );
}

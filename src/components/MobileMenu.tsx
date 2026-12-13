"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { site, whatsappLink } from "@/lib/site";
import { Icon } from "./Icon";

type L = { href: string; label: string };

export function MobileMenu({ links, edits }: { links: L[]; edits: L[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="p-2.5" aria-label="Open menu" aria-expanded={open}>
        <Icon name="menu" className="h-6 w-6" />
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="overlay-in absolute inset-0 bg-ink/40" onClick={close} />
          <nav className="drawer-l absolute inset-y-0 left-0 flex w-[22rem] max-w-[88%] flex-col overflow-y-auto overscroll-contain bg-ivory">
            <div className="flex items-center justify-between border-b border-line px-6 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <span className="font-serif text-lg uppercase tracking-[0.3em]">Menu</span>
              <button type="button" onClick={close} className="-mr-2 p-2" aria-label="Close menu">
                <Icon name="close" className="h-6 w-6" />
              </button>
            </div>
            <ul className="divide-y divide-line border-b border-line px-6 font-serif text-2xl">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={close} className="flex items-center justify-between py-4">
                    {l.label}
                    <Icon name="arrow" className="h-4 w-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="px-6 py-6">
              <p className="eyebrow">Edits</p>
              <ul className="mt-2 text-sm">
                {edits.map((e) => (
                  <li key={e.href}><Link href={e.href} onClick={close} className="block py-2">{e.label}</Link></li>
                ))}
              </ul>
              <p className="eyebrow mt-6">Help</p>
              <ul className="mt-2 text-sm">
                <li><Link href="/care" onClick={close} className="block py-2">Care guide &amp; FAQ</Link></li>
                <li><Link href="/about" onClick={close} className="block py-2">Our story</Link></li>
                <li><a href={whatsappLink(`Hi ${site.name}, I have a question.`)} className="block py-2" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
                <li><a href={`mailto:${site.email}`} className="block py-2">Contact us</a></li>
              </ul>
            </div>
            <p className="pb-safe mt-auto bg-cream px-6 pt-5 text-xs leading-relaxed text-muted">
              Anti-tarnish · Hypoallergenic · 18K gold plated. Free shipping over ₹999.
            </p>
          </nav>
        </div>,
          document.body,
        )}
    </>
  );
}

"use client";

import { useState } from "react";

// Hook this up to your email tool (Klaviyo, Mailchimp, Brevo...) in onSubmit.
export function Newsletter() {
  const [done, setDone] = useState(false);

  if (done) {
    return <p className="font-serif text-2xl text-gold-dark">Thank you. You&apos;re on the list.</p>;
  }

  return (
    <form
      className="flex border-b border-ink"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
      }}
    >
      <label htmlFor="nl-email" className="sr-only">Email address</label>
      <input
        id="nl-email"
        type="email"
        autoComplete="email"
        enterKeyHint="go"
        required
        placeholder="Your email address"
        className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-muted"
      />
      <button type="submit" className="link-u shrink-0 py-3 pl-4 text-[0.72rem] uppercase tracking-[0.2em]">
        Subscribe
      </button>
    </form>
  );
}

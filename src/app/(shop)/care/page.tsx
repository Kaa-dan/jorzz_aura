import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { Promises } from "@/components/Promises";

export const metadata: Metadata = {
  title: "Care guide & FAQ",
  description: "How to keep your anti-tarnish 18K gold plated jewellery shining, and answers to common questions.",
};

const tips = [
  ["Wipe after wear", "A soft, dry cloth removes oils and lotion so the finish stays bright."],
  ["Store it separately", "Keep each piece in its pouch so chains don't tangle or scratch."],
  ["Last on, first off", "Put jewellery on after perfume and makeup, and take it off before bed if you can."],
  ["Skip harsh chemicals", "Chlorine, bleach and abrasive cleaners can wear any plating over time."],
];

const faqs = [
  ["Can I wear it in the shower?", "Yes. Our anti-tarnish seal is made for daily life, including water and sweat. To keep the shine as long as possible, we recommend avoiding pools, hot tubs and the sea."],
  ["Is it safe for sensitive skin?", "Every piece is hypoallergenic: nickel-free and lead-free on a stainless steel base, so it suits most people with sensitive skin."],
  ["Is it real gold?", "It's plated with a layer of real 18K gold over a stainless steel core. You get the look of fine gold jewellery at a fraction of the price."],
  ["How long will it last?", "With simple care, many customers wear their pieces daily for years. Plating can soften with heavy wear, which is why we include a care pouch with every order."],
  ["What is your return policy?", "Unworn pieces in their original packaging can be returned within 7 days of delivery. Earrings can't be returned for hygiene reasons unless faulty."],
];

export default function CarePage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-10 pt-10 sm:px-6 sm:pt-14">
      <header className="text-center">
        <p className="eyebrow">Keep the glow</p>
        <h1 className="mt-3 font-serif text-[2.75rem] leading-none sm:text-6xl">Care guide</h1>
        <p className="mx-auto mt-5 max-w-2xl text-muted">
          Jorzz Aura pieces are made to be worn every day. A few small habits keep them looking new for longer.
        </p>
      </header>

      <ol className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-2 sm:gap-6">
        {tips.map(([t, d], i) => (
          <li key={t} className="flex gap-4 border border-line p-5 sm:gap-5 sm:p-6">
            <span className="font-serif text-4xl text-gold-dark">{i + 1}</span>
            <div>
              <h2 className="font-serif text-2xl">{t}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-16">
        <Promises />
      </section>

      <section className="mt-16 sm:mt-20">
        <h2 className="text-center font-serif text-[2.1rem] leading-tight sm:text-4xl">Frequently asked questions</h2>
        <div className="mt-8 border-t border-line sm:mt-10">
          {faqs.map(([q, a]) => (
            <details key={q} className="border-b border-line py-5">
              <summary className="flex items-center justify-between gap-4 font-serif text-lg sm:text-xl">
                {q}
                <Icon name="chevron" className="chevron h-5 w-5 shrink-0 transition-transform" />
              </summary>
              <p className="pt-3 leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

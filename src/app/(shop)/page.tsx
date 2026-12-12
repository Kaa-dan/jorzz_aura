import Image from "next/image";
import Link from "next/link";
import { TabbedCarousel } from "@/components/Carousel";
import { HeroBanners } from "@/components/HeroBanners";
import { Icon } from "@/components/Icon";
import { ProductArt } from "@/components/ProductArt";
import { ProductRow } from "@/components/ProductCard";
import { categories } from "@/lib/products";
import { getProducts } from "@/lib/server/catalog";
import { getStorefrontContent } from "@/lib/server/content";
import { promises } from "@/lib/site";

// SAMPLE copy. Replace with real reviews (e.g. from Judge.me or Google) before launch.
const testimonials = [
  { quote: "I've showered in my huggies every day for months and they still look brand new.", name: "Customer name", piece: "Everyday Huggie Hoops" },
  { quote: "Finally earrings that don't make my ears itch. The gold looks so expensive.", name: "Customer name", piece: "Pearl Studs" },
  { quote: "Bought the Luna necklace as a gift and ended up ordering one for myself.", name: "Customer name", piece: "Luna Pendant Necklace" },
];

function SectionHead({ eyebrow, title, link }: { eyebrow: string; title: string; link?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 font-serif text-[2.1rem] font-normal leading-tight sm:text-5xl">{title}</h2>
      {link && (
        <Link href={link.href} className="link-u link-u-on mt-5 text-[0.7rem] uppercase tracking-[0.2em]">
          {link.label}
        </Link>
      )}
    </div>
  );
}

export default async function Home() {
  const [all, { hero }] = await Promise.all([getProducts(), getStorefrontContent()]);
  const bestsellers = all.filter((p) => p.bestseller);
  const newIn = [...all.filter((p) => p.isNew), ...all.filter((p) => !p.isNew)].slice(0, 8);
  const gifts = all.filter((p) => p.price < 1500);
  const gallery = [...all].sort((a, b) => a.slug.localeCompare(b.slug)).slice(0, 6);

  return (
    <>
      {/* Hero: banners from the admin when there are any, otherwise the studio image */}
      {hero.length ? (
        <HeroBanners banners={hero} />
      ) : (
      <section className="relative isolate overflow-hidden bg-cream">
        <div className="relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-[calc(100svh-7.25rem)] lg:max-h-[860px] lg:min-h-[560px]">
          <Image
            src="/renders/hero.webp"
            alt="Gold crescent necklace, pearl ring, huggie hoops and halo ring on a warm backdrop"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[80%_50%] lg:object-center"
          />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-ivory/70 via-ivory/10 to-transparent lg:block" />
        </div>
        <div className="lg:absolute lg:inset-0 lg:flex lg:items-center">
          <div className="mx-auto w-full max-w-[90rem] px-5 pb-12 pt-8 sm:px-8 lg:py-0">
            <div className="fade-up max-w-xl">
              <p className="eyebrow">
                <span className="whitespace-nowrap">Anti-tarnish ·</span> <span className="whitespace-nowrap">Hypoallergenic ·</span>{" "}
                <span className="whitespace-nowrap">18K gold plated</span>
              </p>
              <h1 className="mt-4 font-serif text-[3rem] font-normal leading-[0.98] sm:text-7xl lg:mt-5 lg:text-[5.6rem]">
                Gold that stays.
                <br />
                <em className="text-gold-dark">Glow</em> that lasts.
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-ink/75 sm:text-lg lg:mt-6">
                Demi-fine jewellery you can shower, sweat and sleep in. Kind to sensitive skin, finished in rich 18K gold.
              </p>
              <div className="mt-8 flex flex-wrap gap-3 lg:mt-9">
                <Link href="/shop" className="btn btn-dark max-sm:flex-1">
                  Shop <span className="max-sm:hidden">the collection</span><span className="sm:hidden">now</span>
                </Link>
                <Link href="/shop?edit=bestsellers" className="btn btn-outline max-sm:flex-1 lg:bg-ivory/40 lg:backdrop-blur-sm">Bestsellers</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Promise strip */}
      <section aria-label="Our promise" className="border-b border-line">
        <ul className="no-scrollbar mx-auto flex max-w-[90rem] snap-x gap-10 overflow-x-auto px-5 py-5 sm:px-8 lg:justify-between">
          {promises.map((p) => (
            <li key={p.title} className="flex shrink-0 snap-start items-center gap-3 text-[0.7rem] uppercase tracking-[0.18em]">
              <Icon name={p.icon} className="h-5 w-5 text-gold-dark" />
              {p.title}
            </li>
          ))}
          <li className="flex shrink-0 snap-start items-center gap-3 text-[0.7rem] uppercase tracking-[0.18em]">
            <Icon name="truck" className="h-5 w-5 text-gold-dark" />
            Free shipping over ₹999
          </li>
        </ul>
      </section>

      {/* Categories */}
      <section className="reveal mx-auto max-w-[90rem] px-5 pt-16 sm:px-8 sm:pt-24">
        <SectionHead eyebrow="Shop by category" title="Find your everyday piece" />
        <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:px-0 lg:grid-cols-5">
          {categories.map((c) => {
            const cover = all.find((p) => p.category === c.slug && p.bestseller) ?? all.find((p) => p.category === c.slug);
            const count = all.filter((p) => p.category === c.slug).length;
            return (
              <li key={c.slug} className="w-[62%] shrink-0 snap-start sm:w-auto">
                <Link href={`/collections/${c.slug}`} className="group block">
                  <div className="img-fade relative aspect-[3/4] overflow-hidden bg-cream">
                    <div className="relative h-full w-full transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-[1.06]">
                      {cover && <ProductArt product={cover} sizes="(min-width: 1024px) 18vw, 60vw" />}
                    </div>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between">
                    <p className="font-serif text-2xl">{c.name}</p>
                    <span className="text-xs text-muted">{count}</span>
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-[0.68rem] uppercase tracking-[0.18em] text-muted transition-colors group-hover:text-ink">
                    Shop now <Icon name="arrow" className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-x-1" />
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Edits carousel */}
      <section className="reveal mx-auto max-w-[90rem] px-5 pt-20 sm:px-8 sm:pt-28">
        <div className="mb-2 text-center">
          <p className="eyebrow">Most loved</p>
        </div>
        <TabbedCarousel
          tabs={[
            { label: "Bestsellers", content: <ProductRow products={bestsellers} /> },
            { label: "New in", content: <ProductRow products={newIn} /> },
            { label: "Under ₹1,500", content: <ProductRow products={gifts} /> },
          ]}
        />
      </section>

      {/* Editorial split */}
      <section className="reveal mt-20 bg-cream sm:mt-28">
        <div className="mx-auto grid max-w-[90rem] lg:grid-cols-2">
          <div className="relative aspect-[4/5] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[720px]">
            <Image src="/renders/editorial.webp" alt="Emerald solitaire ring resting on a zircon tennis bracelet" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="flex flex-col justify-center px-5 py-14 sm:px-12 sm:py-16 lg:px-20">
            <p className="eyebrow">Why it doesn&apos;t tarnish</p>
            <h2 className="mt-4 font-serif text-4xl font-normal leading-[1.05] sm:text-6xl">
              Made to be <em className="text-gold-dark">lived in</em>.
            </h2>
            <p className="mt-6 max-w-md leading-relaxed text-muted">
              Ordinary fashion jewellery is brass with a thin wash of colour, which is why it turns green. Ours is built in layers, each with a job to do.
            </p>
            <ol className="mt-10 max-w-md divide-y divide-line border-y border-line">
              {[
                ["01", "Hypoallergenic base", "316L stainless steel: strong, nickel-free and lead-free."],
                ["02", "18K gold plating", "A thick layer of real 18K gold for a warm, rich colour."],
                ["03", "Anti-tarnish seal", "A clear coat that locks the gold in against water and sweat."],
              ].map(([n, title, text]) => (
                <li key={n} className="flex gap-4 py-5 sm:gap-6">
                  <span className="font-serif text-xl text-gold-dark">{n}</span>
                  <div>
                    <h3 className="font-serif text-2xl">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link href="/care" className="link-u link-u-on mt-10 self-start text-[0.7rem] uppercase tracking-[0.2em]">
              Read the care guide
            </Link>
          </div>
        </div>
      </section>

      {/* Gift edit: image and copy side by side */}
      <section className="reveal mx-auto max-w-[90rem] px-5 pt-20 sm:px-8 sm:pt-28">
        <Link href="/shop?edit=gifts" className="group grid overflow-hidden bg-blush/50 lg:grid-cols-[1.4fr_1fr]">
          <div className="relative aspect-[4/3] overflow-hidden">
            <Image
              src="/renders/gift.webp"
              alt="Ruby solitaire, twisted band and pearls on blush silk"
              fill
              sizes="(min-width: 1024px) 60vw, 100vw"
              className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-lux)] group-hover:scale-[1.04]"
            />
          </div>
          <div className="flex flex-col justify-center px-5 py-10 sm:px-12 sm:py-12 lg:px-14">
            <p className="eyebrow">The gift edit</p>
            <h2 className="mt-4 font-serif text-4xl font-normal leading-[1.05] sm:text-6xl">
              Little boxes <em className="text-gold-dark">of glow</em>
            </h2>
            <p className="mt-5 max-w-sm leading-relaxed text-muted">
              Every piece arrives gift-ready in our signature box with a care pouch. Thoughtful gifts, all under ₹1,500.
            </p>
            <span className="btn btn-dark mt-8 self-start max-sm:self-stretch sm:mt-9">Shop gifts</span>
          </div>
        </Link>
      </section>

      {/* Testimonials */}
      <section className="reveal mx-auto max-w-[90rem] px-5 pt-20 sm:px-8 sm:pt-28">
        <SectionHead eyebrow="From our community" title="Worn every day, loved for years" />
        <ul className="grid gap-px bg-line md:grid-cols-3">
          {testimonials.map((t, i) => (
            <li key={i} className="flex flex-col bg-ivory px-5 py-9 text-center sm:px-6 sm:py-10 lg:px-10">
              <p className="flex justify-center gap-1 text-gold-dark" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }, (_, n) => (
                  <svg key={n} viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden>
                    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" />
                  </svg>
                ))}
              </p>
              <blockquote className="mt-6 flex-1 font-serif text-[1.35rem] leading-snug sm:text-2xl">“{t.quote}”</blockquote>
              <p className="mt-8 text-[0.68rem] uppercase tracking-[0.18em] text-muted">
                {t.name} · {t.piece}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Social gallery */}
      <section className="reveal mx-auto max-w-[90rem] px-5 pt-20 sm:px-8 sm:pt-28">
        <SectionHead eyebrow="#JorzzAura" title="Styled by you" link={{ href: "https://instagram.com/", label: "Follow on Instagram" }} />
        <ul className="grid grid-cols-3 gap-1.5 sm:gap-3 lg:grid-cols-6">
          {gallery.map((p, i) => (
            <li key={p.slug}>
              <Link href={`/products/${p.slug}`} className="group relative block aspect-square overflow-hidden bg-cream">
                <div className="relative h-full w-full transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover:scale-110">
                  <ProductArt product={p} variant={i % 2} sizes="(min-width: 1024px) 16vw, 33vw" />
                </div>
                <span className="absolute inset-0 flex items-center justify-center bg-ink/0 text-[0.65rem] uppercase tracking-[0.2em] text-ivory opacity-0 transition-all duration-500 group-hover:bg-ink/30 group-hover:opacity-100">
                  Shop
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

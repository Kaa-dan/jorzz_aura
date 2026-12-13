import Image from "next/image";
import Link from "next/link";
import { formatPrice, site } from "@/lib/site";
import { getProducts } from "@/lib/server/catalog";
import { getCategoryLinks } from "@/lib/server/categories";
import { getStorefrontContent } from "@/lib/server/content";
import { AnnouncementBar } from "./AnnouncementBar";
import { CartButton } from "./CartButton";
import { HeaderShell } from "./HeaderShell";
import { MobileMenu } from "./MobileMenu";
import { ProductArt } from "./ProductArt";
import { SearchButton, type SearchItem } from "./Search";

export const edits = [
  { href: "/shop?edit=bestsellers", label: "Bestsellers" },
  { href: "/shop?edit=new", label: "New arrivals" },
  { href: "/shop?edit=gifts", label: "Gifts under ₹1,500" },
];

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 whitespace-nowrap font-serif uppercase leading-none min-[400px]:gap-2.5 sm:gap-3 ${className || "tracking-[0.3em]"}`} aria-label={`${site.name} home`}>
      <Image
        src="/brand/jr-monogram.png"
        alt=""
        width={48}
        height={48}
        priority
        className="h-7 w-7 shrink-0 rounded-full ring-1 ring-gold/40 min-[360px]:h-8 min-[360px]:w-8 min-[400px]:h-9 min-[400px]:w-9 sm:h-11 sm:w-11"
      />
      <span>
        Jorzz <span className="text-gold-dark">Aura</span>
      </span>
    </Link>
  );
}

export async function Header() {
  const [products, { announcements }, categories] = await Promise.all([getProducts(), getStorefrontContent(), getCategoryLinks()]);
  const navLinks = [{ href: "/shop", label: "Shop all" }, ...categories.map((c) => ({ href: `/collections/${c.slug}`, label: c.name }))];
  const featured = products.filter((p) => p.bestseller).slice(0, 2);
  const searchIndex: SearchItem[] = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    price: p.price,
    category: categories.find((c) => c.slug === p.category)?.name ?? p.category,
    stone: p.stone,
    art: { slug: p.slug, name: p.name, category: p.category, stone: p.stone, tint: p.tint, image: p.image },
  }));

  const navItem = "link-u py-1 text-[0.72rem] uppercase tracking-[0.2em]";

  return (
    <>
      <AnnouncementBar messages={announcements} />
      <HeaderShell>
        <div className="mx-auto grid h-full max-w-[90rem] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 min-[400px]:px-4 sm:gap-4 sm:px-8">
          {/* Left: menu on mobile, main nav on desktop */}
          <div className="flex h-full items-center">
            <div className="-ml-2 lg:hidden">
              <MobileMenu links={navLinks} edits={edits} />
            </div>
            <nav aria-label="Main" className="hidden h-full lg:block">
              <ul className="flex h-full items-center gap-8">
                <li className="group/mega flex h-full items-center">
                  <Link href="/shop" className={navItem}>Shop</Link>
                  {/* Mega menu: opens on hover or keyboard focus */}
                  <div className="invisible absolute inset-x-0 top-full border-t border-line bg-ivory opacity-0 shadow-[0_30px_40px_-30px_rgba(42,35,32,0.3)] transition-[opacity,visibility] duration-300 group-focus-within/mega:visible group-focus-within/mega:opacity-100 group-hover/mega:visible group-hover/mega:opacity-100">
                    <div className="mx-auto grid max-w-[90rem] grid-cols-[1fr_1fr_2fr] gap-12 px-8 py-10">
                      <div>
                        <p className="eyebrow">Categories</p>
                        <ul className="mt-5 space-y-3 font-serif text-2xl">
                          {categories.map((c) => (
                            <li key={c.slug}>
                              <Link href={`/collections/${c.slug}`} className="link-u">{c.name}</Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="eyebrow">Edits</p>
                        <ul className="mt-5 space-y-3 text-sm">
                          {edits.map((e) => (
                            <li key={e.href}><Link href={e.href} className="link-u">{e.label}</Link></li>
                          ))}
                          <li><Link href="/shop" className="link-u">Shop all</Link></li>
                        </ul>
                        <p className="eyebrow mt-10">Help</p>
                        <ul className="mt-5 space-y-3 text-sm">
                          <li><Link href="/care" className="link-u">Care guide &amp; FAQ</Link></li>
                          <li><Link href="/about" className="link-u">Our story</Link></li>
                        </ul>
                      </div>
                      <ul className="grid grid-cols-2 gap-5">
                        {featured.map((p) => (
                          <li key={p.slug}>
                            <Link href={`/products/${p.slug}`} className="group/f block">
                              <div className="relative aspect-[4/5] overflow-hidden bg-cream">
                                <div className="relative h-full w-full transition-transform duration-700 ease-[var(--ease-lux)] group-hover/f:scale-105">
                                  <ProductArt product={p} sizes="20vw" />
                                </div>
                              </div>
                              <p className="mt-3 font-serif text-lg">{p.name}</p>
                              <p className="text-[0.7rem] uppercase tracking-[0.16em] text-muted">Bestseller · {formatPrice(p.price)}</p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </li>
                <li><Link href="/shop?edit=new" className={navItem}>New in</Link></li>
                <li><Link href="/shop?edit=bestsellers" className={navItem}>Bestsellers</Link></li>
                <li><Link href="/shop?edit=gifts" className={navItem}>Gifts</Link></li>
              </ul>
            </nav>
          </div>

          <Logo className="text-sm tracking-[0.12em] min-[360px]:text-base min-[360px]:tracking-[0.18em] min-[400px]:text-xl min-[400px]:tracking-[0.3em] sm:text-[1.65rem]" />

          {/* Right: utilities */}
          <div className="-mr-2 flex items-center justify-end sm:mr-0 sm:gap-2">
            <Link href="/care" className={`${navItem} mr-5 hidden xl:inline`}>Care</Link>
            <Link href="/about" className={`${navItem} mr-5 hidden xl:inline`}>Our story</Link>
            <SearchButton items={searchIndex} categories={categories} />
            <CartButton />
          </div>
        </div>
      </HeaderShell>
    </>
  );
}

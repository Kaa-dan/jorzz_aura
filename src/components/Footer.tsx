import Image from "next/image";
import Link from "next/link";
import { getCategoryLinks } from "@/lib/server/categories";
import { site, whatsappLink } from "@/lib/site";
import { Icon } from "./Icon";
import { Newsletter } from "./Newsletter";

export async function Footer() {
  const categories = await getCategoryLinks();
  const col = "text-[0.7rem] uppercase tracking-[0.2em] text-gold";
  const link = "inline-block py-1.5 text-ivory/75 transition-colors hover:text-ivory";
  return (
    <footer className="mt-20 sm:mt-28">
      {/* Newsletter band */}
      <div className="bg-blush/60">
        <div className="mx-auto grid max-w-[90rem] items-center gap-6 px-5 py-12 sm:gap-8 sm:px-8 sm:py-14 lg:grid-cols-2 lg:py-16">
          <div>
            <p className="eyebrow">The Aura list</p>
            <h2 className="mt-3 font-serif text-[2.1rem] font-normal leading-tight sm:text-5xl">10% off your first order</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">New drops, styling notes and members-only offers. No spam, ever.</p>
          </div>
          <div className="w-full max-w-lg lg:justify-self-end">
            <Newsletter />
          </div>
        </div>
      </div>

      <div className="bg-ink text-ivory">
        <div className="mx-auto grid max-w-[90rem] grid-cols-2 gap-x-6 gap-y-10 px-5 py-14 sm:grid-cols-3 sm:px-8 sm:py-16 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-12">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Image src="/brand/crest.png" alt="" width={640} height={416} sizes="192px" className="mb-5 h-auto w-40 sm:w-48" />
            <p className="font-serif text-2xl uppercase tracking-[0.3em] sm:text-3xl">
              Jorzz <span className="text-gold">Aura</span>
            </p>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ivory/65">{site.description}</p>
            <ul className="mt-6 space-y-3 text-sm text-ivory/75 sm:mt-8">
              <li className="flex items-center gap-3"><Icon name="shield" className="h-4 w-4 text-gold" /> Anti-tarnish promise</li>
              <li className="flex items-center gap-3"><Icon name="return" className="h-4 w-4 text-gold" /> Easy 7-day returns</li>
              <li className="flex items-center gap-3"><Icon name="lock" className="h-4 w-4 text-gold" /> Order now, pay by Google Pay</li>
            </ul>
          </div>
          <div>
            <p className={col}>Shop</p>
            <ul className="mt-3 text-sm sm:mt-4">
              <li><Link href="/shop" className={link}>Shop all</Link></li>
              {categories.map((c) => (
                <li key={c.slug}><Link href={`/collections/${c.slug}`} className={link}>{c.name}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className={col}>Edits</p>
            <ul className="mt-3 text-sm sm:mt-4">
              <li><Link href="/shop?edit=bestsellers" className={link}>Bestsellers</Link></li>
              <li><Link href="/shop?edit=new" className={link}>New arrivals</Link></li>
              <li><Link href="/shop?edit=gifts" className={link}>Gifts under ₹1,500</Link></li>
            </ul>
          </div>
          <div>
            <p className={col}>Help</p>
            <ul className="mt-3 text-sm sm:mt-4">
              <li><Link href="/care" className={link}>Care guide &amp; FAQ</Link></li>
              <li><Link href="/about" className={link}>Our story</Link></li>
              <li><a href={whatsappLink(`Hi ${site.name}, I have a question.`)} className={link} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
              <li><a href={`mailto:${site.email}`} className={link}>Contact us</a></li>
              <li><a href={site.instagram} className={link} rel="noopener">Instagram</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-ivory/10">
          <div className="pb-safe mx-auto flex max-w-[90rem] flex-col gap-3 px-5 pt-6 text-xs text-ivory/50 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:pb-6">
            <p>© {site.name}. All rights reserved.</p>
            <p className="tracking-[0.12em]">Pay by Google Pay</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

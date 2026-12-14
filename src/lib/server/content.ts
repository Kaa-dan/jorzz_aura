import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { formatPrice, site } from "@/lib/site";
import { couponStatus, describeCoupon } from "./coupons";
import { collections } from "./db";

export const CONTENT_TAG = "content";

export const defaultAnnouncements = [
  `Free shipping on orders over ${formatPrice(site.freeShippingThreshold)}`,
  "Anti-tarnish promise on every piece",
  "Gift-ready in our signature box",
  "Delivery across India",
];

export type HeroBanner = {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  image: string;
  mobileImage?: string;
  tone: "dark" | "light";
};

/**
 * Banners, announcement messages and featured offers for the storefront.
 * Refreshed in the background every 15 minutes, so scheduled banners and offers
 * can switch a little late (checkout always re-checks coupons). Admin edits refresh it at once through CONTENT_TAG.
 */
export async function getStorefrontContent() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 60 * 60 * 24 * 30 });
  cacheTag(CONTENT_TAG);
  const { banners, settings, coupons } = await collections();
  const now = new Date();
  const [bannerDocs, settingsDoc, featured] = await Promise.all([
    banners
      .find({
        active: true,
        // Missing (or null) dates mean "no limit".
        startsAt: { $not: { $gt: now } },
        endsAt: { $not: { $lte: now } },
      })
      .sort({ position: 1, createdAt: 1 })
      .limit(6)
      .toArray(),
    settings.findOne({ _id: "site" }),
    coupons.find({ active: true, featured: true }).sort({ updatedAt: -1 }).limit(3).toArray(),
  ]);

  const hero: HeroBanner[] = bannerDocs.map((b) => ({
    id: b._id.toHexString(),
    eyebrow: b.eyebrow || undefined,
    title: b.title,
    subtitle: b.subtitle || undefined,
    ctaLabel: b.ctaLabel || undefined,
    ctaHref: b.ctaHref || undefined,
    image: b.image,
    mobileImage: b.mobileImage || undefined,
    tone: b.tone,
  }));

  const offers = featured
    .filter((c) => couponStatus(c, now) === "active")
    .map((c) => `Use code ${c.code}: ${c.description || describeCoupon(c)}`);
  const announcements = settingsDoc?.announcements?.length ? settingsDoc.announcements : defaultAnnouncements;

  return { hero, announcements: [...offers, ...announcements] };
}

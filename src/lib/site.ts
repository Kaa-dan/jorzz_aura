// Brand-wide settings. Change these in one place.
export const site = {
  name: "Jorzz Aura",
  tagline: "Anti-tarnish, hypoallergenic, 18K gold plated jewellery",
  description:
    "Everyday demi-fine jewellery that keeps its glow. Anti-tarnish, hypoallergenic and plated in 18K gold.",
  currency: "INR",
  locale: "en-IN",
  freeShippingThreshold: 999,
  shippingFee: 79,
  codEnabled: true,
  codFee: 49, // extra charge for cash on delivery; set 0 to waive
  instagram: "https://instagram.com/",
  email: "hello@example.com",
};

const formatter = new Intl.NumberFormat(site.locale, {
  style: "currency",
  currency: site.currency,
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number) {
  return formatter.format(amount);
}

// The three promises the brand is built on. Shown on the home page,
// product pages and the care guide.
export const promises = [
  {
    title: "Anti-tarnish",
    text: "A protective coat locks in the colour, so it won't turn green or fade with daily wear.",
    icon: "shield",
  },
  {
    title: "Hypoallergenic",
    text: "Nickel-free and lead-free. Made for sensitive skin and all-day comfort.",
    icon: "leaf",
  },
  {
    title: "18K gold plated",
    text: "A rich layer of 18K gold for the warm glow of fine jewellery, without the price.",
    icon: "spark",
  },
  {
    title: "Gift-ready",
    text: "Every piece arrives in a signature Jorzz Aura box with a care pouch.",
    icon: "gift",
  },
] as const;

const costFormatter = new Intl.NumberFormat(site.locale, {
  style: "currency",
  currency: site.currency,
  maximumFractionDigits: 2,
});

/** Like formatPrice, but keeps paise: purchase costs are often fractional. */
export function formatCost(amount: number) {
  return costFormatter.format(amount);
}

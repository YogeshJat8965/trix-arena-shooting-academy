import { PACKAGES } from "@/content/packages";
import { BOOKING } from "@/lib/booking/config";
import { SITE } from "@/content/site";

/**
 * The public origin, for canonical URLs, Open Graph, the sitemap and structured data.
 * SITE_URL wins; otherwise the host's own production URL (Vercel or Netlify); localhost last.
 */
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.SITE_URL ||
  (vercelUrl ? `https://${vercelUrl}` : process.env.URL) ||
  "http://localhost:3000"
).replace(/\/$/, "");

/** Pages for the sitemap (and the order search engines see them in). */
export const PUBLIC_PAGES = ["/", "/book", "/about", "/terms", "/privacy", "/refund-policy"] as const;

const live = PACKAGES.filter((p) => p.active);
const prices = live.map((p) => p.price);

/**
 * schema.org structured data for the range: a SportsActivityLocation (a kind of
 * LocalBusiness) with address, hours, phone and the packages as offers. Facts still to
 * confirm (street address, map pin) come from SITE and update with it.
 */
export function localBusinessJsonLd() {
  const [open, close] = [SITE.hours.open, SITE.hours.close];
  return {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    "@id": `${SITE_URL}/#range`,
    name: SITE.name,
    alternateName: SITE.shortName,
    description: SITE.description,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/badge.svg`,
    image: `${SITE_URL}/og.jpg`,
    telephone: SITE.phone.primary.replace(/\s+/g, ""),
    email: SITE.email,
    priceRange: `₹${Math.min(...prices).toLocaleString("en-IN")}–₹${Math.max(...prices).toLocaleString("en-IN")}`,
    currenciesAccepted: "INR",
    paymentAccepted: "UPI, Credit Card, Debit Card, Net Banking",
    address: {
      "@type": "PostalAddress",
      streetAddress: SITE.address.split(",")[0],
      addressLocality: "Pune",
      addressRegion: "Maharashtra",
      addressCountry: "IN",
    },
    hasMap: SITE.mapsUrl,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: open,
        closes: close,
      },
    ],
    makesOffer: live.map((p) => ({
      "@type": "Offer",
      name: p.name,
      description:
        p.format === "group"
          ? `${p.hook} ${p.price} rupees per person, ${BOOKING.group.minPeople}–${BOOKING.group.maxPeople} shooters, ${p.loadout.length} guns each.`
          : `${p.hook} ${p.people} ${p.people > 1 ? "shooters" : "shooter"}, ${p.loadout.length} guns.`,
      price: p.price,
      priceCurrency: "INR",
      url: `${SITE_URL}/book?package=${p.id}`,
      availability: "https://schema.org/InStock",
    })),
  };
}

// ------------------------------------------------------------------ page metadata

export const DEFAULT_TITLE = "Trix Arena Shooting Academy | Airgun range in Dhanori, Pune";
export const OG_IMAGE = {
  // JPEG, ~90 KB: WhatsApp skips link previews whose image is much over 300 KB
  url: "/og.jpg",
  type: "image/jpeg",
  width: 1200,
  height: 630,
  alt: "Trix Arena: your aim, your game, your bragging rights",
};
export const OG_BASE = {
  type: "website" as const,
  locale: "en_IN",
  siteName: SITE.name,
  images: [OG_IMAGE],
};

/** Title, description, canonical URL and Open Graph for one page. */
export function pageMeta(o: { title?: string; description: string; path: string }) {
  const full = o.title ? `${o.title} | ${SITE.shortName}` : DEFAULT_TITLE;
  return {
    title: o.title ?? { absolute: DEFAULT_TITLE },
    description: o.description,
    alternates: { canonical: o.path },
    openGraph: { ...OG_BASE, title: full, description: o.description, url: o.path },
  };
}

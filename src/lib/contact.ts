import { SITE } from "@/content/site";
import { PACKAGES } from "@/content/packages";

export const telHref = (n: string = SITE.phone.primary) => `tel:${n.replace(/\s+/g, "")}`;

export const whatsappHref = (text = "Hi Trix Arena! I'd like to book a lane.") =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;

export const mapsHref = SITE.mapsUrl;

/** Cheapest live package, for "from ₹1,999" lines. */
export const fromPrice = Math.min(...PACKAGES.filter((p) => p.active).map((p) => p.price));

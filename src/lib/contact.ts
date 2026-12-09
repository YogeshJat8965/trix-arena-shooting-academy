import { SITE } from "@/content/site";
import { PACKAGES } from "@/content/packages";

export const telHref = (n: string = SITE.phone.primary) => `tel:${n.replace(/\s+/g, "")}`;

export const whatsappHref = (text = "Hi Trix Arena! I'd like to book a lane.") =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;

export const mapsHref = SITE.mapsUrl;

/** Cheapest live package, for "from ₹1,999" lines. */
// the cheapest way in for one visitor (Group's per-person price needs 2+ people, so it's left out)
export const fromPrice = Math.min(...PACKAGES.filter((p) => p.active && p.format !== "group").map((p) => p.price));

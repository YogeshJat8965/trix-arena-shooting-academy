/**
 * Business facts. Anything not confirmed by the client yet is listed in CONFIRM below
 * and shows up highlighted on /styleguide/content. Update both when the client answers.
 */
export const SITE = {
  name: "Trix Arena Shooting Academy",
  shortName: "Trix Arena",
  tagline: "Your aim. Your game. Your bragging rights.",
  description:
    "Supervised airgun and CO₂ shooting in Dhanori, Pune. Solo, couple and duo sessions from ₹1,999. Book your lane online.",
  area: "Dhanori, Pune",
  address: "Dhanori, Pune, Maharashtra", // TBC: full street address
  hours: { open: "12:00", close: "21:00", label: "12 noon – 9 PM", days: "Every day" }, // TBC: weekly off
  phone: { primary: "+91 87701 86261", secondary: "+91 92843 00678" },
  whatsapp: "918770186261", // TBC: which number is on WhatsApp
  email: "hello@trixarena.in", // TBC: real address + domain
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Trix+Arena+Shooting+Academy+Dhanori+Pune", // TBC: exact pin
  instagram: "", // TBC
} as const;

export type ConfirmItem = { field: string; placeholder: string; why: string };

/** Open questions for the client. Each one has a sensible placeholder in the copy. */
export const CONFIRM: ConfirmItem[] = [
  { field: "Lanes per slot", placeholder: "Assumed 4", why: "Sets how many bookings each time slot can take." },
  { field: "Session length", placeholder: "About 1 hour", why: "Slot length, and the FAQ answer." },
  { field: "Weekly off", placeholder: "Open every day", why: "Closed days can't be booked." },
  {
    field: "Main / WhatsApp number",
    placeholder: "8770186261 for both",
    why: "Shown in the header, footer and booking.",
  },
  {
    field: "Full address + map pin",
    placeholder: "Dhanori, Pune",
    why: "Contact page (needed for Razorpay KYC) and directions.",
  },
  { field: "Business email", placeholder: "hello@trixarena.in", why: "Contact page, booking emails." },
  { field: "Minimum age", placeholder: "12+, under-18s with a guardian", why: "FAQ and safety rules." },
  {
    field: "Cancellation wording",
    placeholder: "Reschedule up to 24 h before; no online cancellation",
    why: "Policy page and FAQ.",
  },
  { field: "Do shooters keep their paper target?", placeholder: "Yes", why: "The BRAG step in How it works." },
  { field: "Safety glasses provided?", placeholder: "Yes", why: "Package inclusions and safety rules." },
  { field: "Instagram handle", placeholder: "None shown", why: "Footer and share links." },
  {
    field: "Registered business name (+ GSTIN if any)",
    placeholder: "Trix Arena Shooting Academy",
    why: "About page and policies; must match the Razorpay KYC documents.",
  },
  {
    field: "Policy pages read by the owner",
    placeholder: "Our drafts (Terms, Privacy, Refunds)",
    why: "Legal text the business stands behind; ideally checked by their CA or lawyer.",
  },
];

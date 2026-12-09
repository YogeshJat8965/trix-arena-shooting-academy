import { BOOKING } from "@/lib/booking/config";
import type { GunId } from "./guns";

export type LoadoutItem = {
  /** One gun, or a choice between two ("pt92" | "m1911"). */
  guns: GunId[];
  pellets: number;
};

export type Package = {
  id: string;
  name: string;
  /**
   * "solo" = one shooter, one lane; "duo" = two shooters sharing the pellets, a lane each;
   * "group" = 3–21 people, priced per person, a lane each (see lib/booking/plan.ts).
   */
  format: "solo" | "duo" | "group";
  /** Shooters the price covers (a group: per person). */
  people: 1 | 2;
  /** Price in rupees, all-inclusive, as on the posters (a group: per person). */
  price: number;
  priceUnit: string;
  hook: string;
  lines: string[];
  loadout: LoadoutItem[];
  /** Photo keys (images.generated.json). Duo cards are split portraits: blue | red. */
  image: string | { blue: string; red: string };
  /** Seasonal packages show only inside their window. Inactive ones never show. */
  active: boolean;
  window?: { from: string; to: string };
  cta: string;
};

const SIDEARM: GunId[] = ["pt92", "m1911"];

export const PACKAGES: Package[] = [
  {
    id: "solo-shooter",
    name: "Solo Shooter",
    format: "solo",
    people: 1,
    price: 1999,
    priceUnit: "per person",
    hook: "You vs the target.",
    lines: ["Main character energy. Precision included."],
    loadout: [
      { guns: ["nx100"], pellets: 10 },
      { guns: SIDEARM, pellets: 10 },
      { guns: ["harpy"], pellets: 10 },
      { guns: ["snr357"], pellets: 6 },
      { guns: ["px100"], pellets: 10 },
    ],
    image: "solo",
    active: true,
    cta: "Book Solo",
  },
  {
    id: "couple-date",
    name: "Couple Date",
    format: "duo",
    people: 2,
    price: 3200,
    priceUnit: "for two",
    hook: "Two hearts. One target.",
    lines: ["Friendly competition.", "Who's the better shot? Date night will decide."],
    loadout: [
      { guns: ["nx100"], pellets: 20 },
      { guns: SIDEARM, pellets: 20 },
      { guns: ["harpy"], pellets: 20 },
      { guns: ["snr357"], pellets: 12 },
      { guns: ["px100"], pellets: 20 },
    ],
    image: "couple",
    active: true,
    cta: "Book Couple Date",
  },
  {
    id: "bro-code",
    name: "Bro Code",
    format: "duo",
    people: 2,
    price: 3000,
    priceUnit: "for two",
    hook: "Aim. Roast. Repeat.",
    lines: ["Big talk? Let the targets decide.", "Unlimited bragging rights."],
    loadout: [
      { guns: SIDEARM, pellets: 20 },
      { guns: ["harpy"], pellets: 20 },
      { guns: ["snr357"], pellets: 12 },
      { guns: ["px100"], pellets: 20 },
    ],
    image: { blue: "bro-blue", red: "bro-red" },
    active: true,
    cta: "Book Bro Code",
  },
  {
    id: "sis-code",
    name: "Sis Code",
    format: "duo",
    people: 2,
    price: 3000,
    priceUnit: "for two",
    hook: "Two sisters. One epic experience.",
    lines: ["Partners in gossip. Rivals at the target.", "Less gossip. More bullseyes."],
    loadout: [
      { guns: SIDEARM, pellets: 20 },
      { guns: ["harpy"], pellets: 20 },
      { guns: ["snr357"], pellets: 12 },
      { guns: ["px100"], pellets: 20 },
    ],
    image: { blue: "sis-blue", red: "sis-red" },
    active: true,
    cta: "Book Sis Code",
  },
  {
    id: "group",
    name: "Group",
    format: "group",
    people: 1,
    price: 1500,
    priceUnit: "per person",
    hook: "Tight group. Big crew.",
    lines: [
      "Birthdays, office teams, the whole gang: 3 to 21 shooters, a lane each.",
      "More than 7? You shoot in batches, back to back.",
    ],
    // confirmed by the client: 36 pellets per person (Solo's guns without the NX100)
    loadout: [
      { guns: SIDEARM, pellets: 10 },
      { guns: ["harpy"], pellets: 10 },
      { guns: ["snr357"], pellets: 6 },
      { guns: ["px100"], pellets: 10 },
    ],
    image: "target-holes",
    active: true,
    cta: "Book Group",
  },
  {
    id: "sibling-showdown",
    name: "Sibling Showdown",
    format: "duo",
    people: 2,
    price: 3200,
    priceUnit: "for both siblings",
    hook: "Same parents. Different aim.",
    lines: ["This Bhai Dooj, gift a shooting experience.", "Who's the favourite child? Let the scoreboard decide."],
    loadout: [
      { guns: ["nx100"], pellets: 20 },
      { guns: SIDEARM, pellets: 20 },
      { guns: ["harpy"], pellets: 20 },
      { guns: ["snr357"], pellets: 12 },
      { guns: ["px100"], pellets: 20 },
    ],
    image: { blue: "bro-blue", red: "sis-blue" },
    // Bhai Dooj special. Switch on with next year's dates.
    active: false,
    window: { from: "2027-10-25", to: "2027-11-05" },
    cta: "Book for both",
  },
];

/** Shared by every package (as printed on the posters). */
export const INCLUDED = ["Safety briefing", "Supervised shooting", "Safety glasses", "Airgun & CO₂"] as const;

export const totalPellets = (p: Package) => p.loadout.reduce((s, l) => s + l.pellets, 0);

/** "Solo · 1 shooter", "Duo · 2 shooters", "Group · 3–21 shooters". */
export const formatLabel = (p: Pick<Package, "format">) =>
  p.format === "group"
    ? `Group · ${BOOKING.group.minPeople}–${BOOKING.group.maxPeople} shooters`
    : p.format === "duo"
      ? "Duo · 2 shooters"
      : "Solo · 1 shooter";
export const gunCount = (p: Package) => p.loadout.length;
export const formatINR = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Packages on sale today (seasonal ones only inside their window).
 * Pass the date explicitly from server code: Cache Components won't prerender a render
 * that reads the clock.
 */
export function activePackages(today = new Date()) {
  const iso = today.toISOString().slice(0, 10);
  return PACKAGES.filter((p) => p.active && (!p.window || (iso >= p.window.from && iso <= p.window.to)));
}

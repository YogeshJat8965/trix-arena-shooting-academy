export type GunId = "nx100" | "pt92" | "m1911" | "harpy" | "snr357" | "px100";

export type Gun = {
  id: GunId;
  /** Name as printed on the client's posters. */
  name: string;
  maker: string;
  kind: string;
  /** Nickname used on the site. */
  role: string;
  line: string;
  /** Only features visible on the posters; no unconfirmed specs (calibre, fps). */
  features: string[];
  /**
   * Spec-sheet callouts, in % of the drawing's box (components/brand/gun-drawings): point (x, y) on the gun, label anchor
   * (lx, ly). ly < 0 puts the label above the gun, ly > 100 below it.
   */
  callouts: { label: string; x: number; y: number; lx: number; ly: number }[];
};

export const GUNS: Record<GunId, Gun> = {
  nx100: {
    id: "nx100",
    name: "NX100",
    maker: "Precihole",
    kind: "Air rifle",
    role: "The Classic",
    line: "Full-size rifle, open sights. Where everyone starts, and where most people get hooked.",
    features: ["Full-length stock", "Open sights"],
    callouts: [
      { label: "Open sights", x: 38.6, y: 5, lx: 33, ly: -55 },
      { label: "Full-length stock", x: 87, y: 50, lx: 81, ly: 135 },
    ],
  },
  pt92: {
    id: "pt92",
    name: "PT92",
    maker: "Mouser",
    kind: "Pistol",
    role: "The Sidearm",
    line: "Black and gold, all business. Pick this or the M1911 at the range.",
    features: ["Pistol grip", "Gold accents"],
    callouts: [
      { label: "Gold accents", x: 93, y: 12, lx: 80, ly: -16 },
      { label: "Pistol grip", x: 81, y: 64, lx: 90, ly: 114 },
    ],
  },
  m1911: {
    id: "m1911",
    name: "M1911",
    maker: "Mouser",
    kind: "Pistol",
    role: "The Sidearm",
    line: "The silhouette everyone knows. Silver slide, wooden grips.",
    features: ["Silver slide", "Wooden grips"],
    callouts: [
      { label: "Silver slide", x: 31, y: 12, lx: 24, ly: -16 },
      { label: "Wooden grips", x: 81, y: 64, lx: 90, ly: 114 },
    ],
  },
  harpy: {
    id: "harpy",
    name: "Harpy + Red Dot",
    maker: "Precihole",
    kind: "Carbine",
    role: "The Tactical",
    line: "Put the dot on the target and squeeze. That's the whole lesson.",
    features: ["Red-dot sight", "Folding stock"],
    callouts: [
      { label: "Red-dot sight", x: 49.5, y: 12, lx: 44, ly: -40 },
      { label: "Folding stock", x: 85, y: 47, lx: 82, ly: 135 },
    ],
  },
  snr357: {
    id: "snr357",
    name: "SNR 357",
    maker: "Crosman",
    kind: "Revolver",
    role: "The Six-Shooter",
    line: "Six in the cylinder. Make every one count.",
    features: ["Six-shot cylinder", "Revolver grip"],
    callouts: [
      { label: "Six-shot cylinder", x: 54, y: 22, lx: 46, ly: -14 },
      { label: "Revolver grip", x: 88, y: 65, lx: 90, ly: 112 },
    ],
  },
  px100: {
    id: "px100",
    name: "PX100",
    maker: "Precihole",
    kind: "Scoped rifle",
    role: "The Sniper",
    line: "Scope up, breathe out, wait for it.",
    features: ["Telescopic sight", "Shaped stock"],
    callouts: [
      { label: "Telescopic sight", x: 44, y: 18, lx: 40, ly: -30 },
      { label: "Shaped stock", x: 83, y: 52, lx: 80, ly: 140 },
    ],
  },
};

/** Arsenal order on the page. PT92 and M1911 share one slot ("choose one"). */
export const LINEUP: (GunId | ["pt92", "m1911"])[] = ["nx100", ["pt92", "m1911"], "harpy", "snr357", "px100"];


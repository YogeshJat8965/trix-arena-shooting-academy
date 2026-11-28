/** Page lanes: section ids on the home page, in order. */
export const LANES = [
  { id: "experiences", label: "Experiences", lane: 1 },
  { id: "arsenal", label: "Arsenal", lane: 2 },
  { id: "how-it-works", label: "How it works", lane: 3 },
  { id: "safety", label: "Safety", lane: 4 },
  { id: "gallery", label: "Gallery", lane: 5 },
  { id: "faq", label: "FAQ", lane: 6 },
  { id: "visit", label: "Visit", lane: 7 },
] as const;

export type LaneId = (typeof LANES)[number]["id"];

/** The desktop bar has room for six; Gallery lives in the mobile menu and footer. */
export const DESKTOP_LANES = LANES.filter((l) => l.id !== "gallery");

export const laneNo = (n: number) => String(n).padStart(2, "0");

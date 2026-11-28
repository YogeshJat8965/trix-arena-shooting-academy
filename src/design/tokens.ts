/**
 * Design tokens as data, for the styleguide and for code that needs raw values (canvas,
 * emails, OG images). The CSS source of truth is src/app/globals.css (@theme). Keep the
 * two in sync.
 */
export type Swatch = {
  token: string;
  hex: string;
  role: string;
  group: "neutral" | "paper" | "accent";
};

export const SWATCHES: Swatch[] = [
  { token: "ink-0", hex: "#0B0B0D", role: "Deepest: hero, footer", group: "neutral" },
  { token: "ink", hex: "#111113", role: "Base background", group: "neutral" },
  { token: "ink-2", hex: "#18181B", role: "Cards, plates", group: "neutral" },
  { token: "ink-3", hex: "#232328", role: "Raised, inputs", group: "neutral" },
  { token: "steel", hex: "#3A3A42", role: "Lines only, never text", group: "neutral" },
  { token: "mute", hex: "#9A9AA3", role: "Secondary text on ink", group: "neutral" },
  { token: "bone", hex: "#ECE8E1", role: "Primary text on ink", group: "neutral" },
  { token: "paper", hex: "#EFE9DC", role: "Target-paper sections", group: "paper" },
  { token: "paper-2", hex: "#E4DCCB", role: "Cards on paper", group: "paper" },
  { token: "paper-ink", hex: "#1A1A1C", role: "Text on paper", group: "paper" },
  { token: "paper-mute", hex: "#5C5A55", role: "Secondary text on paper", group: "paper" },
  { token: "red", hex: "#FB4A40", role: "Primary accent · Player Red · urgency", group: "accent" },
  { token: "red-cta", hex: "#DC3128", role: "Book button (white text)", group: "accent" },
  { token: "red-deep", hex: "#B42318", role: "Red text on paper", group: "accent" },
  { token: "blue", hex: "#24C5F9", role: "Secondary accent · Player Blue · focus", group: "accent" },
  { token: "blue-deep", hex: "#0A6A93", role: "Blue text on paper", group: "accent" },
];

/** Target share of the page each family should occupy (PLAN.md §3.1). */
export const SHARE = [
  { label: "Dark neutrals", pct: 60, hex: "#111113" },
  { label: "Bone / paper", pct: 30, hex: "#EFE9DC" },
  { label: "Red", pct: 7, hex: "#FB4A40" },
  { label: "Blue", pct: 3, hex: "#24C5F9" },
];

/** Text/background pairs that ship. Each must pass WCAG AA (4.5:1, or 3:1 for large). */
export const TEXT_PAIRS: { fg: string; bg: string; label: string; large?: boolean }[] = [
  { fg: "#ECE8E1", bg: "#111113", label: "bone on ink" },
  { fg: "#9A9AA3", bg: "#111113", label: "mute on ink" },
  { fg: "#9A9AA3", bg: "#18181B", label: "mute on ink-2" },
  { fg: "#FB4A40", bg: "#111113", label: "red on ink" },
  { fg: "#24C5F9", bg: "#111113", label: "blue on ink" },
  { fg: "#FFFFFF", bg: "#DC3128", label: "white on red-cta" },
  { fg: "#1A1A1C", bg: "#EFE9DC", label: "paper-ink on paper" },
  { fg: "#5C5A55", bg: "#EFE9DC", label: "paper-mute on paper" },
  { fg: "#B42318", bg: "#EFE9DC", label: "red-deep on paper" },
  { fg: "#0A6A93", bg: "#EFE9DC", label: "blue-deep on paper" },
];

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

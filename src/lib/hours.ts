import { SITE } from "@/content/site";

export type RangeStatus = { open: boolean; label: string; tone: "live" | "urgent" | "neutral" };

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Minutes since midnight in India (the range's clock), regardless of the visitor's zone. */
export function istMinutes(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

/** "Open now · till 9 PM", "Opens at 12 noon", … for the navbar and footer. */
export function rangeStatus(now: Date): RangeStatus {
  const t = istMinutes(now);
  const open = toMinutes(SITE.hours.open);
  const close = toMinutes(SITE.hours.close);
  if (t < open) return { open: false, label: "Opens at 12 noon", tone: "neutral" };
  if (t >= close) return { open: false, label: "Closed · opens 12 noon", tone: "neutral" };
  if (close - t <= 30) return { open: true, label: "Closing soon · 9 PM", tone: "urgent" };
  return { open: true, label: "Open now · till 9 PM", tone: "live" };
}

import type { Package } from "@/content/packages";
import { BOOKING } from "./config";
import { addHours, closingTime, slotStarts } from "./slots";
import type { DayAvailability } from "./types";

/**
 * How much of the range a booking takes. One lane per shooter: Solo 1 lane, the duo
 * packages 2 (one each), a Group one lane per person. A group bigger than the range
 * shoots in equal batches back to back: 10 people = 2 batches of 5 = 5 lanes for 2 hours.
 * Pure: the booking flow, the owner page and the server all use it, so they always agree.
 */
export type Plan = {
  /** Shooters. */
  people: number;
  /** Lanes taken in each hour. */
  lanes: number;
  /** Hours, back to back (= batches for a group). */
  hours: number;
};

export const isGroup = (p: Pick<Package, "format">) => p.format === "group";

/** Batches for a group: as few hours as the lanes allow, the people split evenly. */
export function groupPlan(people: number, lanes: number = BOOKING.lanes): Plan {
  const hours = Math.max(1, Math.ceil(people / lanes));
  return { people, lanes: Math.ceil(people / hours), hours };
}

export function planFor(p: Pick<Package, "format" | "people">, people?: number): Plan {
  if (isGroup(p)) return groupPlan(people ?? BOOKING.group.minPeople);
  return p.format === "duo" ? { people: 2, lanes: 2, hours: 1 } : { people: 1, lanes: 1, hours: 1 };
}

/** The price in rupees: per person for a group, per package otherwise. */
export const priceFor = (p: Pick<Package, "format" | "price">, people?: number) =>
  isGroup(p) ? p.price * (people ?? BOOKING.group.minPeople) : p.price;

/** "2 batches of 5", "batches of 5, 5 and 4" (people split as evenly as the lanes allow). */
export function batchesLabel(plan: Plan) {
  if (plan.hours === 1) return "all together";
  const sizes: number[] = [];
  let left = plan.people;
  for (let h = plan.hours; h > 0; h--) {
    const n = Math.ceil(left / h);
    sizes.push(n);
    left -= n;
  }
  return sizes.every((n) => n === sizes[0])
    ? `${plan.hours} batches of ${sizes[0]}`
    : `batches of ${sizes.slice(0, -1).join(", ")} and ${sizes.at(-1)}`;
}

/** The hours a booking starting at `start` covers, or null if it runs past closing. */
export function spanOf(start: string, hours: number) {
  const end = addHours(start, hours);
  if (end > closingTime()) return null;
  return { end, starts: slotStarts().filter((s) => s >= start && s < end) };
}

/**
 * Can this plan start at `start` on this day (as the website shows it)? Why not, if not:
 * "past" (closed for booking), "full" (no lane at all), "short" (some lanes, not enough in
 * one of its hours: `at` and `free` say where), "closing" (runs past closing).
 */
export function fitAt(
  day: DayAvailability,
  start: string,
  plan: Pick<Plan, "lanes" | "hours">,
):
  | { ok: true }
  | { ok: false; why: "past" | "full" | "closing" }
  | { ok: false; why: "short"; at: string; free: number } {
  const first = day.slots.find((s) => s.start === start);
  if (!first || day.closed || first.status === "past") return { ok: false, why: "past" };
  if (first.lanesLeft === 0) return { ok: false, why: "full" };
  const span = spanOf(start, plan.hours);
  if (!span) return { ok: false, why: "closing" };
  for (const s of span.starts) {
    const slot = day.slots.find((x) => x.start === s);
    const free = !slot || slot.status === "past" ? 0 : slot.lanesLeft;
    if (free < plan.lanes) return { ok: false, why: "short", at: s, free };
  }
  return { ok: true };
}

/** Start times on this day where the plan fits. */
export const fittingStarts = (day: DayAvailability, plan: Pick<Plan, "lanes" | "hours">) =>
  day.slots.filter((s) => fitAt(day, s.start, plan).ok).length;

export type Fit = ReturnType<typeof fitAt>;
export type NoFit = Extract<Fit, { ok: false }>;

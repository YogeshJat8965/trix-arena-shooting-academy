import { BOOKING } from "./config";
import { isBookable, isClosedDay, slotEnd, slotStarts } from "./slots";
import type { DayAvailability, Slot } from "./types";

/**
 * How many lanes are free, from what occupies them. Pure, so the server and the tests
 * share it. Times are IST "HH:MM"; ranges are [start, end).
 */

/** Something on the range's clock that takes lanes: a booking or a calendar entry. */
export type Occupancy = { start: string; end: string; lanes?: number };

/** What the owner's Google Calendar says, already parsed (see calendar-rules.ts). */
export type CalendarState = {
  /** Days closed by an all-day event. */
  closedDays: string[];
  /** Timed entries that take lanes (phone bookings, BLOCKs), per day. */
  blocks: Record<string, Occupancy[]>;
};

export const EMPTY_CALENDAR: CalendarState = { closedDays: [], blocks: {} };

const overlaps = (a: Occupancy, start: string, end: string) => a.start < end && a.end > start;

/** Lanes taken in the slot starting at `start` (each booking or calendar entry counts its `lanes`, default 1). */
export function lanesTaken(start: string, bookings: Occupancy[], blocks: Occupancy[] = []) {
  const end = slotEnd(start);
  let n = 0;
  for (const b of bookings) if (overlaps(b, start, end)) n += b.lanes ?? 1;
  for (const b of blocks) if (overlaps(b, start, end)) n += b.lanes ?? 1;
  return n;
}

/**
 * The first hour of [start, end) with fewer than `lanes` free, and how many are free there;
 * null when the whole span fits. Every booking change checks this under the day lock.
 */
export function shortfall(
  start: string,
  end: string,
  lanes: number,
  bookings: Occupancy[],
  blocks: Occupancy[] = [],
): { start: string; free: number } | null {
  for (const s of slotStarts()) {
    if (s < start || s >= end) continue;
    const free = BOOKING.lanes - lanesTaken(s, bookings, blocks);
    if (free < lanes) return { start: s, free: Math.max(0, free) };
  }
  return null;
}

export function statusFor(lanesLeft: number): Slot["status"] {
  if (lanesLeft <= 0) return "full";
  if (lanesLeft === 1) return "few";
  return "open";
}

export const isDayClosed = (date: string, calendar: CalendarState) =>
  isClosedDay(date) || calendar.closedDays.includes(date);

/** One day of the date strip: every slot with lanes left, or "past" once it can't be booked. */
export function dayAvailability(
  date: string,
  now: Date,
  bookings: Occupancy[],
  calendar: CalendarState = EMPTY_CALENDAR,
): DayAvailability {
  const closed = isDayClosed(date, calendar);
  const blocks = calendar.blocks[date] ?? [];
  return {
    date,
    closed,
    slots: slotStarts().map((start) => {
      if (closed || !isBookable(date, start, now)) return { start, lanesLeft: 0, status: "past" as const };
      const lanesLeft = Math.max(0, BOOKING.lanes - lanesTaken(start, bookings, blocks));
      return { start, lanesLeft, status: statusFor(lanesLeft) };
    }),
  };
}

import type { CalendarState, Occupancy } from "./capacity";
import { BOOKING } from "./config";
import { addDays, istNow } from "./slots";

/**
 * The owner runs the range from a Google Calendar. Rules (also in the owner guide):
 *  - a timed event takes 1 lane for the hours it covers (phone / walk-in booking)
 *  - "BLOCK" in the title takes every lane for those hours
 *  - an all-day event closes the whole day
 *  - events this site created for online bookings carry the booking id; moving one
 *    reschedules the booking, deleting one cancels it
 * Pure: turns the API's events into lane occupancy, so it can be tested offline.
 */

/** The parts of a Google Calendar event we read. */
export type CalendarEvent = {
  id: string;
  status?: "confirmed" | "tentative" | "cancelled";
  summary?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  extendedProperties?: { private?: Record<string, string> };
};

/** Where an online booking's event sits now (after any drag by the owner). */
export type BookingEventPosition = {
  bookingId: string;
  eventId: string;
  cancelled: boolean;
  date?: string;
  start?: string;
  end?: string;
};

export const BOOKING_ID_KEY = "trixBookingId";

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** A timed event on the range's clock (IST), clipped to the day it starts on. */
function timedRange(ev: CalendarEvent) {
  if (!ev.start?.dateTime || !ev.end?.dateTime) return null;
  const s = istNow(new Date(ev.start.dateTime));
  const e = istNow(new Date(ev.end.dateTime));
  const end = e.date > s.date ? "24:00" : hhmm(e.minutes);
  if (end <= hhmm(s.minutes)) return null;
  return { date: s.date, start: hhmm(s.minutes), end };
}

export const isBlockTitle = (title = "") => /\bblock(ed)?\b/i.test(title);

export function parseCalendar(events: CalendarEvent[]): { state: CalendarState; bookings: BookingEventPosition[] } {
  const closed = new Set<string>();
  const blocks: Record<string, Occupancy[]> = {};
  const bookings: BookingEventPosition[] = [];

  for (const ev of events) {
    const bookingId = ev.extendedProperties?.private?.[BOOKING_ID_KEY];
    const cancelled = ev.status === "cancelled";

    if (bookingId) {
      const r = cancelled ? null : timedRange(ev);
      bookings.push({ bookingId, eventId: ev.id, cancelled, ...(r ?? {}) });
      continue; // bookings are counted from the database, not from here
    }
    if (cancelled) continue;

    if (ev.start?.date && ev.end?.date) {
      // all-day: end date is exclusive
      for (let d = ev.start.date; d < ev.end.date; d = addDays(d, 1)) closed.add(d);
      continue;
    }

    const r = timedRange(ev);
    if (!r) continue;
    (blocks[r.date] ??= []).push({
      start: r.start,
      end: r.end,
      lanes: isBlockTitle(ev.summary) ? BOOKING.lanes : 1,
    });
  }

  return { state: { closedDays: [...closed].sort(), blocks }, bookings };
}

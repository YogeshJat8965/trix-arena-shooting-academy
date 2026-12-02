import { BOOKING } from "./config";

/**
 * Calendar maths on the range's clock (IST), independent of the visitor's time zone.
 * Pure functions: used by the UI now and by the server in Phase 8.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** IST calendar date, minutes since midnight and weekday for an instant. */
export function istNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BOOKING.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, minutes: Number(get("hour")) * 60 + Number(get("minute")), weekday: weekdayOf(date) };
}

/** "YYYY-MM-DD" → UTC midnight Date (safe for pure calendar arithmetic). */
const utc = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const weekdayOf = (date: string) => utc(date).getUTCDay();

export function addDays(date: string, n: number) {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Today (IST) and the following days that can be booked. */
/** The quick date strip: today + the next 13 days. */
export function bookingDays(now: Date, days: number = BOOKING.stripDays) {
  const today = istNow(now).date;
  return Array.from({ length: days }, (_, i) => addDays(today, i));
}

/** The last day anyone can book online (today + a year). */
export const lastBookableDate = (now: Date) => addDays(istNow(now).date, BOOKING.daysAhead - 1);

/** Whole days from one "YYYY-MM-DD" to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000);

/** Slot starts for a day: "12:00" … "20:00". */
export function slotStarts() {
  const out: string[] = [];
  for (let h = BOOKING.firstSlotHour; h <= BOOKING.lastSlotHour; h += BOOKING.slotMinutes / 60)
    out.push(`${pad(h)}:00`);
  return out;
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** "HH:MM" plus whole hours ("13:00" + 3 → "16:00"). */
export const addHours = (hhmm: string, hours: number) => {
  const m = toMinutes(hhmm) + hours * 60;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

/** Closing time: the end of the last slot ("21:00"). */
export const closingTime = () => `${pad(BOOKING.lastSlotHour + BOOKING.slotMinutes / 60)}:00`;

export const slotEnd = (start: string) => {
  const m = toMinutes(start) + BOOKING.slotMinutes;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const isClosedDay = (date: string) => (BOOKING.closedWeekdays as readonly number[]).includes(weekdayOf(date));

/** A slot can't be booked once it's inside the same-day cutoff (or in the past). */
export function isBookable(date: string, start: string, now: Date) {
  const n = istNow(now);
  if (date < n.date) return false;
  if (date > n.date) return true;
  return toMinutes(start) - n.minutes >= BOOKING.cutoffMinutes;
}

// ---------------------------------------------------------------------- labels

/** "17:00" → "5 PM", "12:00" → "12 noon" ("12 PM" when `short`, for tight grids). */
export function timeLabel(hhmm: string, short = false) {
  const [h, m] = hhmm.split(":").map(Number);
  if (h === 12 && m === 0 && !short) return "12 noon";
  const hr = h % 12 || 12;
  return `${hr}${m ? `:${pad(m)}` : ""} ${h < 12 ? "AM" : "PM"}`;
}
export const timeRange = (start: string) => `${timeLabel(start)} – ${timeLabel(slotEnd(start))}`;

const fmt = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts }).format(utc(date));

export function dateLabel(date: string) {
  return {
    weekday: fmt(date, { weekday: "short" }),
    day: fmt(date, { day: "numeric" }),
    month: fmt(date, { month: "short" }),
    long: fmt(date, { weekday: "long", day: "numeric", month: "long" }),
    short: fmt(date, { weekday: "short", day: "numeric", month: "short" }),
  };
}

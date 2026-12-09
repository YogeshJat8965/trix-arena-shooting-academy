import "server-only";
import { createSign } from "node:crypto";
import { BOOKING_ID_KEY, type CalendarEvent } from "@/lib/booking/calendar-rules";
import { addDays } from "@/lib/booking/slots";
import type { Env } from "./env";

/**
 * Google Calendar over REST with a service account (no SDK). The owner shares the
 * "Trix Bookings" calendar with the service account's email ("Make changes to events").
 */

type Google = NonNullable<Env["google"]>;

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const IST = "+05:30";

let token: { value: string; expires: number; for: string } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

/** OAuth2 service-account flow: a signed JWT exchanged for a 1-hour access token. */
async function accessToken(g: Google) {
  if (token && token.for === g.clientEmail && token.expires > Date.now() + 60_000) return token.value;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({ iss: g.clientEmail, scope: SCOPE, aud: g.tokenUrl, iat: now, exp: now + 3600 }),
  );
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(g.privateKey);
  const res = await fetch(g.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(signature)}`,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Google token: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000, for: g.clientEmail };
  return token.value;
}

async function call<T>(g: Google, path: string, init?: { method?: string; body?: unknown; query?: URLSearchParams }) {
  const url = `${g.apiBase}/calendars/${encodeURIComponent(g.calendarId)}${path}${init?.query ? `?${init.query}` : ""}`;
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: { authorization: `Bearer ${await accessToken(g)}`, "content-type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Google Calendar ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

/** Every event (deleted ones too, to notice cancellations) between two IST dates, inclusive. */
export async function listEvents(g: Google, from: string, to: string): Promise<CalendarEvent[]> {
  const out: CalendarEvent[] = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      timeMin: `${from}T00:00:00${IST}`,
      timeMax: `${addDays(to, 1)}T00:00:00${IST}`,
      singleEvents: "true",
      showDeleted: "true",
      maxResults: "2500",
      fields: "nextPageToken,items(id,status,summary,start,end,extendedProperties)",
    });
    if (pageToken) query.set("pageToken", pageToken);
    const page = await call<{ items?: CalendarEvent[]; nextPageToken?: string }>(g, "/events", { query });
    out.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return out;
}

/**
 * Booking events (ones this site made) changed since `since`: moved, edited or deleted.
 * One cheap Google call, no database: the scheduled sync uses it to decide whether there
 * is anything to apply before waking the database.
 */
export async function bookingEventsChangedSince(g: Google, since: Date): Promise<number> {
  let n = 0;
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      updatedMin: since.toISOString(),
      singleEvents: "true",
      showDeleted: "true",
      maxResults: "2500",
      fields: "nextPageToken,items(id,extendedProperties)",
    });
    if (pageToken) query.set("pageToken", pageToken);
    const page = await call<{ items?: CalendarEvent[]; nextPageToken?: string }>(g, "/events", { query });
    n += (page.items ?? []).filter((e) => e.extendedProperties?.private?.[BOOKING_ID_KEY]).length;
    pageToken = page.nextPageToken;
  } while (pageToken);
  return n;
}

export type BookingEventInput = {
  bookingId: string;
  date: string;
  start: string;
  end: string;
  title: string;
  description: string;
};

/** The booking as an event in the owner's calendar. Default reminders apply. */
export async function createBookingEvent(g: Google, b: BookingEventInput) {
  const ev = await call<{ id: string }>(g, "/events", {
    method: "POST",
    body: {
      summary: b.title,
      description: b.description,
      start: { dateTime: `${b.date}T${b.start}:00${IST}`, timeZone: "Asia/Kolkata" },
      end: { dateTime: `${b.date}T${b.end}:00${IST}`, timeZone: "Asia/Kolkata" },
      colorId: "11", // tomato: online bookings stand out from manual entries
      extendedProperties: { private: { [BOOKING_ID_KEY]: b.bookingId } },
      reminders: { useDefault: true },
    },
  });
  return ev.id;
}

/** New title / notes on a booking's event (e.g. the "DUE" tag dropped once the balance is paid). */
export async function updateBookingEvent(g: Google, eventId: string, b: { title: string; description: string }) {
  await call(g, `/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: { summary: b.title, description: b.description },
  });
}

/** Remove a booking's event (cancelled on the owner page). Already gone counts as done. */
export async function deleteBookingEvent(g: Google, eventId: string) {
  const url = `${g.apiBase}/calendars/${encodeURIComponent(g.calendarId)}/events/${encodeURIComponent(eventId)}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { authorization: `Bearer ${await accessToken(g)}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok && res.status !== 404 && res.status !== 410)
    throw new Error(`Google Calendar delete: ${res.status} ${await res.text()}`);
}

/** One event by id (to follow a booking the owner dragged outside the listed window). */
export async function getEvent(g: Google, eventId: string): Promise<CalendarEvent | null> {
  try {
    return await call<CalendarEvent>(g, `/events/${encodeURIComponent(eventId)}`, {
      query: new URLSearchParams({ fields: "id,status,summary,start,end,extendedProperties" }),
    });
  } catch (err) {
    if (String(err).includes(": 404") || String(err).includes(": 410")) return null;
    throw err;
  }
}

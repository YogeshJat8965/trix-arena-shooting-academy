import { generateKeyPairSync, verify } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/lib/booking/calendar-rules";
import { BookingError } from "@/lib/booking/types";

/**
 * The owner's Google Calendar as the admin panel, against a fake Google: the service
 * account login, blocks and closed days, booking events, and the owner's drags and
 * deletions flowing back into the bookings.
 */
const { keys } = vi.hoisted(() => {
  process.env.BOOKING_PGLITE_DIR = "memory://";
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.OWNER_EMAIL;
  return { keys: { publicKey: "" } };
});
vi.mock("@/server/email/send", () => ({ sendEmail: async (): Promise<void> => undefined }));

import { clearCalendarCache, confirmBooking, getAvailability, holdBooking } from "@/server/booking/service";
import { db } from "@/server/db";
import { bookings } from "@/server/db/schema";

const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const DATE = "2026-12-03";
const CAL_ID = "trix-bookings@group.calendar.google.com";
const SA = "trix-site@trix-arena.iam.gserviceaccount.com";

const google = {
  events: [] as CalendarEvent[],
  created: [] as Record<string, unknown>[],
  lookedUp: [] as string[],
  jwtClaims: null as Record<string, unknown> | null,
  down: false,
};
let server: http.Server;

const startOf = (e: CalendarEvent) => e.start?.dateTime ?? `${e.start?.date}T00:00:00+05:30`;

beforeAll(async () => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  keys.publicKey = pair.publicKey.export({ type: "spki", format: "pem" }).toString();
  const privatePem = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  server = http.createServer((rq, rs) => {
    let data = "";
    rq.on("data", (c) => (data += c));
    rq.on("end", () => {
      const url = new URL(rq.url!, "http://x");
      rs.setHeader("content-type", "application/json");
      if (google.down) {
        rs.statusCode = 503;
        return rs.end("{}");
      }
      if (url.pathname === "/token") {
        const [h, c, s] = new URLSearchParams(data).get("assertion")!.split(".");
        const ok = verify("RSA-SHA256", Buffer.from(`${h}.${c}`), keys.publicKey, Buffer.from(s, "base64url"));
        google.jwtClaims = ok ? JSON.parse(Buffer.from(c, "base64url").toString()) : null;
        if (!ok) rs.statusCode = 401;
        return rs.end(JSON.stringify({ access_token: "tok_123", expires_in: 3600 }));
      }
      if (rq.headers.authorization !== "Bearer tok_123") {
        rs.statusCode = 401;
        return rs.end("{}");
      }
      const base = `/calendars/${encodeURIComponent(CAL_ID)}/events`;
      if (url.pathname === base && rq.method === "GET") {
        const min = Date.parse(url.searchParams.get("timeMin")!);
        const max = Date.parse(url.searchParams.get("timeMax")!);
        const items = google.events.filter((e) => Date.parse(startOf(e)) >= min && Date.parse(startOf(e)) < max);
        return rs.end(JSON.stringify({ items }));
      }
      if (url.pathname === base && rq.method === "POST") {
        const ev = { id: `ev${google.created.length + 1}`, status: "confirmed", ...JSON.parse(data) };
        google.created.push(ev);
        google.events.push(ev);
        return rs.end(JSON.stringify(ev));
      }
      if (url.pathname.startsWith(`${base}/`)) {
        const id = decodeURIComponent(url.pathname.slice(base.length + 1));
        google.lookedUp.push(id);
        const ev = google.events.find((e) => e.id === id);
        rs.statusCode = ev ? 200 : 404;
        return rs.end(JSON.stringify(ev ?? {}));
      }
      rs.statusCode = 404;
      rs.end("{}");
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    GOOGLE_SERVICE_ACCOUNT_EMAIL: SA,
    GOOGLE_PRIVATE_KEY: privatePem.replace(/\n/g, "\\n"), // as pasted into a dashboard
    GOOGLE_CALENDAR_ID: CAL_ID,
    GOOGLE_API_BASE: origin,
    GOOGLE_TOKEN_URL: `${origin}/token`,
  });
});
afterAll(() => server.close());
beforeEach(async () => {
  await (await db()).delete(bookings);
  Object.assign(google, { events: [], created: [], lookedUp: [], down: false });
  clearCalendarCache();
});

let n = 0;
const req = (start: string, date = DATE) => ({
  packageId: "solo-shooter",
  date,
  start,
  customer: { name: `Guest ${++n}`, phone: "9876543210", email: `g${n}@example.com` },
  consent: true as const,
});
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? e.code : `crash: ${e}`),
  );
const day = async (date = DATE) => {
  clearCalendarCache();
  return (await getAvailability(T0)).find((d) => d.date === date)!;
};
const lanes = (d: Awaited<ReturnType<typeof day>>, start: string) => d.slots.find((s) => s.start === start)!.lanesLeft;
const timed = (id: string, summary: string, date: string, from: string, to: string): CalendarEvent => ({
  id,
  summary,
  status: "confirmed",
  start: { dateTime: `${date}T${from}:00+05:30` },
  end: { dateTime: `${date}T${to}:00+05:30` },
});

describe("Google Calendar as the admin", () => {
  it("logs in as the service account with a signed JWT", async () => {
    await day();
    expect(google.jwtClaims).toMatchObject({
      iss: SA,
      scope: "https://www.googleapis.com/auth/calendar.events",
      aud: expect.stringMatching(/\/token$/),
    });
  });

  it("phone bookings take a lane, BLOCK takes all, all-day closes the day", async () => {
    google.events = [
      timed("p1", "Kulkarni family (phone)", DATE, "15:00", "16:00"),
      timed("b1", "BLOCK school group", DATE, "17:00", "19:00"),
      { id: "c1", summary: "Closed", status: "confirmed", start: { date: "2026-12-04" }, end: { date: "2026-12-05" } },
    ];
    const d = await day();
    expect(lanes(d, "15:00")).toBe(3);
    expect(d.slots.find((s) => s.start === "17:00")!.status).toBe("full");
    expect(d.slots.find((s) => s.start === "18:00")!.status).toBe("full");
    expect((await day("2026-12-04")).closed).toBe(true);

    expect(await outcome(holdBooking(req("17:00"), { now: T0 }))).toBe("slot_full");
    expect(await outcome(holdBooking(req("13:00", "2026-12-04"), { now: T0 }))).toBe("slot_full");
    for (let i = 0; i < 3; i++) expect(await outcome(holdBooking(req("15:00"), { now: T0 }))).toBe("ok");
    expect(await outcome(holdBooking(req("15:00"), { now: T0 }))).toBe("slot_full");
  });

  it("a paid booking appears in the calendar; the owner's drag reschedules it, deleting cancels it", async () => {
    const h = await holdBooking(req("15:00"), { now: T0 });
    const b = await confirmBooking(
      { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: "pay_x", signature: "mock" } },
      T0,
    );
    expect(google.created).toHaveLength(1);
    expect(google.created[0]).toMatchObject({
      summary: expect.stringContaining(b.code),
      start: { dateTime: `${DATE}T15:00:00+05:30`, timeZone: "Asia/Kolkata" },
      end: { dateTime: `${DATE}T16:00:00+05:30` },
      extendedProperties: { private: { trixBookingId: b.id } },
    });
    const row = async () => (await (await db()).select().from(bookings)).find((r) => r.id === b.id)!;
    expect((await row()).calendarEventId).toBe("ev1");
    expect(lanes(await day(), "15:00")).toBe(3); // counted once, not twice

    // owner drags the event to 6 PM
    Object.assign(google.events[0], timed("ev1", "", DATE, "18:00", "19:00"), { summary: google.created[0].summary });
    let d = await day();
    expect(await row()).toMatchObject({ date: DATE, start: "18:00", end: "19:00" });
    expect(lanes(d, "15:00")).toBe(4);
    expect(lanes(d, "18:00")).toBe(3);

    // owner deletes it
    google.events[0].status = "cancelled";
    d = await day();
    expect((await row()).status).toBe("cancelled");
    expect(lanes(d, "18:00")).toBe(4);
  });

  it("follows a booking dragged beyond the 14-day window", async () => {
    const h = await holdBooking(req("15:00"), { now: T0 });
    await confirmBooking(
      { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: "pay_y", signature: "mock" } },
      T0,
    );
    Object.assign(google.events[0], timed("ev1", "moved", "2026-12-20", "14:00", "15:00"));
    await day();
    expect(google.lookedUp).toContain("ev1");
    const [r] = await (await db()).select().from(bookings);
    expect(r).toMatchObject({ date: "2026-12-20", start: "14:00", status: "confirmed" });
  });

  it("keeps taking bookings when Google is down", async () => {
    google.down = true;
    expect(lanes(await day(), "15:00")).toBe(4);
    expect(await outcome(holdBooking(req("15:00"), { now: T0 }))).toBe("ok");
  });
});

import { generateKeyPairSync, verify } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalendarEvent } from "@/lib/booking/calendar-rules";
import { BOOKING } from "@/lib/booking/config";
import { BookingError } from "@/lib/booking/types";

/**
 * The owner's Google Calendar as the admin panel, against a fake Google: the service
 * account login, blocks and closed days, booking events, and the owner's drags and
 * deletions flowing back into the bookings.
 */
const { keys, sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.BOOKING_SECRET = "calendar-test-secret";
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.OWNER_EMAIL;
  return { keys: { publicKey: "" }, sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email): Promise<void> => {
    sent.push(m);
  },
}));

import type { Email } from "@/server/email/send";
import {
  cancelBooking,
  clearCalendarCache,
  confirmBooking,
  createDeskBooking,
  getAvailability,
  holdBooking,
  syncCalendar,
  syncKey,
} from "@/server/booking/service";
import { env } from "@/server/env";
import { ownerForgot, ownerReset } from "@/server/owner-auth";
import { db } from "@/server/db";
import { migrateTestDb } from "./pg";
import { bookings, ownerAuth } from "@/server/db/schema";

const L = BOOKING.lanes;
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const DATE = "2026-12-03";
const CAL_ID = "trix-bookings@group.calendar.google.com";
const SA = "trix-site@trix-arena.iam.gserviceaccount.com";

const google = {
  events: [] as CalendarEvent[],
  created: [] as Record<string, unknown>[],
  deleted: [] as string[],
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
      if (url.pathname === base && rq.method === "GET" && url.searchParams.has("updatedMin")) {
        // "what changed since…" (the scheduled sync's cheap first question)
        const since = url.searchParams.get("updatedMin")!;
        const items = google.events.filter((e) => (e as { updated?: string }).updated! >= since);
        return rs.end(JSON.stringify({ items }));
      }
      if (url.pathname === base && rq.method === "GET") {
        const min = Date.parse(url.searchParams.get("timeMin")!);
        const max = Date.parse(url.searchParams.get("timeMax")!);
        const items = google.events.filter((e) => Date.parse(startOf(e)) >= min && Date.parse(startOf(e)) < max);
        return rs.end(JSON.stringify({ items }));
      }
      if (url.pathname === base && rq.method === "POST") {
        const ev = {
          id: `ev${google.created.length + 1}`,
          status: "confirmed",
          updated: new Date(T0.getTime() - 3 * 3600_000).toISOString(), // made a while before the sync runs
          ...JSON.parse(data),
        };
        google.created.push(ev);
        google.events.push(ev);
        return rs.end(JSON.stringify(ev));
      }
      if (url.pathname.startsWith(`${base}/`) && rq.method === "DELETE") {
        // Google keeps a deleted event, marked cancelled (listed with showDeleted)
        const id = decodeURIComponent(url.pathname.slice(base.length + 1));
        const ev = google.events.find((e) => e.id === id);
        if (!ev || ev.status === "cancelled") {
          rs.statusCode = 410;
          return rs.end("{}");
        }
        google.deleted.push(id);
        Object.assign(ev, { status: "cancelled", updated: new Date().toISOString() });
        rs.statusCode = 204;
        return rs.end();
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
beforeAll(migrateTestDb);
beforeEach(async () => {
  await (await db()).delete(bookings);
  Object.assign(google, { events: [], created: [], deleted: [], lookedUp: [], down: false });
  clearCalendarCache();
  sent.length = 0;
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
const day = async (date = DATE, now = T0) => {
  clearCalendarCache();
  return (await getAvailability(now)).find((d) => d.date === date)!;
};
const paidBooking = async (start = "15:00", date = DATE) => {
  const h = await holdBooking(req(start, date), { now: T0 });
  const b = await confirmBooking(
    { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: `pay_${n}`, signature: "mock" } },
    T0,
  );
  sent.length = 0; // drop the confirmation emails
  return b;
};
const toCustomer = (email: string) => sent.filter((m) => m.to === email);
const lanes = (d: Awaited<ReturnType<typeof day>>, start: string) => d.slots.find((s) => s.start === start)!.lanesLeft;
const timed = (id: string, summary: string, date: string, from: string, to: string): CalendarEvent => ({
  id,
  summary,
  status: "confirmed",
  start: { dateTime: `${date}T${from}:00+05:30` },
  end: { dateTime: `${date}T${to}:00+05:30` },
});

const OWNER_PW = "DeskOwner2026";
const ownerSession = async () => {
  const key = env().ownerKey;
  await (await db()).delete(ownerAuth); // a fresh owner login per test (reset links are once a minute)
  await ownerForgot(key, T0);
  const token = decodeURIComponent(sent.at(-1)!.text!.match(/reset=([^\s]+)/)![1]);
  const { session } = await ownerReset(key, token, OWNER_PW, T0);
  sent.length = 0;
  return session;
};
const desk = (start = "15:00") => ({
  key: env().ownerKey,
  packageId: "solo-shooter",
  date: DATE,
  start,
  name: "Franchise Group",
  email: "group@example.com",
  note: "Franchise: Skyline",
  price: 1500,
  paid: 500,
  paidVia: "cash",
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
    expect(lanes(d, "15:00")).toBe(L - 1);
    expect(d.slots.find((s) => s.start === "17:00")!.status).toBe("full");
    expect(d.slots.find((s) => s.start === "18:00")!.status).toBe("full");
    expect((await day("2026-12-04")).closed).toBe(true);

    expect(await outcome(holdBooking(req("17:00"), { now: T0 }))).toBe("slot_full");
    expect(await outcome(holdBooking(req("13:00", "2026-12-04"), { now: T0 }))).toBe("slot_full");
    for (let i = 0; i < L - 1; i++) expect(await outcome(holdBooking(req("15:00"), { now: T0 }))).toBe("ok");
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
    expect(lanes(await day(), "15:00")).toBe(L - 1); // counted once, not twice

    // owner drags the event to 6 PM
    Object.assign(google.events[0], timed("ev1", "", DATE, "18:00", "19:00"), { summary: google.created[0].summary });
    let d = await day();
    expect(await row()).toMatchObject({ date: DATE, start: "18:00", end: "19:00" });
    expect(lanes(d, "15:00")).toBe(L);
    expect(lanes(d, "18:00")).toBe(L - 1);

    // owner deletes it
    google.events[0].status = "cancelled";
    d = await day();
    expect((await row()).status).toBe("cancelled");
    expect(lanes(d, "18:00")).toBe(L);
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
    expect(lanes(await day(), "15:00")).toBe(L);
    expect(await outcome(holdBooking(req("15:00"), { now: T0 }))).toBe("ok");
  });

  it("emails the customer when the owner moves their booking", async () => {
    const b = await paidBooking("15:00");
    Object.assign(google.events[0], timed("ev1", "", DATE, "18:00", "19:00"));
    // several servers reading the calendar at once still send one email
    clearCalendarCache();
    await Promise.all([getAvailability(T0), getAvailability(T0), getAvailability(T0)]);
    const mails = toCustomer(b.customer.email);
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toContain(`Booking moved`);
    expect(mails[0].subject).toContain(b.code);
    expect(mails[0].text).toMatch(/Now: .*6 PM/);
    expect(mails[0].text).toMatch(/Was: .*3 PM/);
    expect(mails[0].attachments?.[0].filename).toBe(`trix-arena-${b.code}.ics`);

    // stretching only the end time isn't news
    Object.assign(google.events[0], timed("ev1", "", DATE, "18:00", "19:30"));
    await day();
    expect(toCustomer(b.customer.email)).toHaveLength(1);
  });

  it("emails the customer when the owner deletes their booking", async () => {
    const b = await paidBooking("15:00");
    google.events[0].status = "cancelled";
    await day();
    await day(); // read again: still one email
    const mails = toCustomer(b.customer.email);
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toContain(`Booking cancelled`);
    expect(mails[0].text).toContain(b.code);
  });

  it("doesn't email about sessions that are already over", async () => {
    const b = await paidBooking("15:00");
    google.events[0].status = "cancelled"; // owner tidies up the calendar afterwards
    await day(DATE, new Date("2026-12-03T12:00:00Z")); // 5:30 PM IST, after the 3 PM session
    const [r] = await (await db()).select().from(bookings);
    expect(r.status).toBe("cancelled");
    expect(toCustomer(b.customer.email)).toHaveLength(0);
  });

  it("the scheduled sync picks up changes with nobody on the site, and needs its key", async () => {
    const b = await paidBooking("15:00");
    Object.assign(google.events[0], { status: "cancelled", updated: T0.toISOString() }); // deleted just now
    expect(await outcome(syncCalendar("wrong", T0))).toBe("invalid");
    expect(toCustomer(b.customer.email)).toHaveLength(0);
    expect(await syncCalendar(syncKey(), T0)).toEqual({ ok: true, changed: 1 });
    expect(toCustomer(b.customer.email)).toHaveLength(1);
  });

  it("when no booking event changed, the scheduled sync leaves the database asleep", async () => {
    const b = await paidBooking("15:00");
    // a manual walk-in added just now isn't a booking event; the booking's own event is old
    google.events.push({
      ...timed("walkin", "Walk-in", DATE, "17:00", "18:00"),
      updated: T0.toISOString(),
    } as CalendarEvent);
    // even a booking event deleted long ago (before the look-back) isn't re-read
    google.events[0].status = "cancelled";
    expect(await syncCalendar(syncKey(), T0)).toEqual({ ok: true, changed: 0 });
    const [r] = await (await db()).select().from(bookings);
    expect(r.status).toBe("confirmed"); // untouched: the database wasn't consulted
    expect(toCustomer(b.customer.email)).toHaveLength(0);
  });

  it("a desk entry goes into the calendar (DESK · …) and emails the customer; deleting the event cancels it", async () => {
    const session = await ownerSession();
    const b = await createDeskBooking(desk(), session, T0);
    expect(google.created).toHaveLength(1);
    expect(google.created[0]).toMatchObject({
      summary: `DESK · Solo Shooter · Franchise Group · ${b.code} · DUE ₹1,000`,
      start: { dateTime: `${DATE}T15:00:00+05:30` },
      extendedProperties: { private: { trixBookingId: b.id } },
    });
    expect(String(google.created[0].description)).toContain("Paid ₹500 at the desk (cash)");
    expect(lanes(await day(), "15:00")).toBe(L - 1);
    expect(toCustomer("group@example.com").map((m) => m.subject)).toEqual([
      expect.stringContaining(`Lane booked: Solo Shooter`),
    ]);

    google.events[0].status = "cancelled";
    expect(lanes(await day(), "15:00")).toBe(L);
    const [r] = await (await db()).select().from(bookings);
    expect(r).toMatchObject({ status: "cancelled", cancelledBy: null }); // from the calendar, not the owner page
    expect(toCustomer("group@example.com").map((m) => m.subject)).toEqual([
      expect.stringContaining("Lane booked"),
      expect.stringContaining("Booking cancelled"),
    ]);
  });

  it("cancelled on the owner page: the event leaves the calendar (later, if Google was down)", async () => {
    const session = await ownerSession();
    const b = await createDeskBooking(desk(), session, T0);
    const c = await cancelBooking({ key: env().ownerKey, bookingId: b.id, password: OWNER_PW }, session, T0);
    expect(c).toMatchObject({ status: "cancelled", cancelledBy: "Owner", canCancel: false });
    expect(google.deleted).toEqual(["ev1"]);
    expect(lanes(await day(), "15:00")).toBe(L);
    const row = async (id: string) => (await (await db()).select().from(bookings)).find((x) => x.id === id)!;
    expect((await row(b.id)).calendarEventId).toBeNull();
    await day(); // reading the calendar afterwards sees the deleted event: nothing changes, no second email
    expect(toCustomer("group@example.com").filter((m) => m.subject.includes("cancelled"))).toHaveLength(1);

    // Google down at the moment of cancelling: the booking is cancelled anyway, the event goes later
    const b2 = await createDeskBooking(desk("16:00"), session, T0);
    google.down = true;
    await cancelBooking({ key: env().ownerKey, bookingId: b2.id, password: OWNER_PW }, session, T0);
    expect((await row(b2.id)).calendarEventId).toBe("ev2");
    google.down = false;
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ["Date"] }); // the sweep runs at most once a minute
    try {
      await getAvailability(T0);
    } finally {
      vi.useRealTimers();
    }
    expect(google.deleted).toEqual(["ev1", "ev2"]);
    expect((await row(b2.id)).calendarEventId).toBeNull();
  });

  it("a group of 10: one 2-hour event; dragging it moves both hours; cancelling frees both", async () => {
    const h = await holdBooking({ ...req("15:00"), packageId: "group", people: 10 }, { now: T0 });
    const b = await confirmBooking(
      { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: "pay_grp", signature: "mock" } },
      T0,
    );
    expect(google.created).toHaveLength(1);
    expect(google.created[0]).toMatchObject({
      summary: expect.stringMatching(/^\[TEST\] Group · 10 people · 5 lanes · Guest \d+ · TRX-/),
      start: { dateTime: `${DATE}T15:00:00+05:30` },
      end: { dateTime: `${DATE}T17:00:00+05:30` },
    });
    let d = await day();
    expect([lanes(d, "15:00"), lanes(d, "16:00"), lanes(d, "17:00")]).toEqual([L - 5, L - 5, L]);

    // the owner drags it to 6–8 PM: both batches move, the customer is told
    sent.length = 0;
    Object.assign(google.events[0], timed("ev1", String(google.created[0].summary), DATE, "18:00", "20:00"));
    d = await day();
    expect([lanes(d, "15:00"), lanes(d, "16:00"), lanes(d, "18:00"), lanes(d, "19:00")]).toEqual([L, L, L - 5, L - 5]);
    expect(toCustomer(b.customer.email).map((m) => m.subject)).toEqual([expect.stringContaining("Booking moved")]);
    expect(toCustomer(b.customer.email)[0].text).toContain("Now: Thursday, 3 December, 6 PM – 8 PM");

    // cancelled on the owner page: both hours free, the event goes
    const session = await ownerSession();
    await cancelBooking({ key: env().ownerKey, bookingId: b.id, password: OWNER_PW }, session, T0);
    d = await day();
    expect([lanes(d, "18:00"), lanes(d, "19:00")]).toEqual([L, L]);
    expect(google.deleted).toEqual(["ev1"]);
  });

  it("the scheduled sync covers the whole year: a booking months ahead deleted in the calendar is cancelled", async () => {
    const far = "2027-04-10";
    const h = await holdBooking(req("15:00", far), { now: T0 });
    const b = await confirmBooking(
      { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: "pay_far", signature: "mock" } },
      T0,
    );
    expect(google.created.at(-1)).toMatchObject({ start: { dateTime: `${far}T15:00:00+05:30` } });
    sent.length = 0;
    Object.assign(google.events.at(-1)!, { status: "cancelled", updated: T0.toISOString() });
    await syncCalendar(syncKey(), T0);
    const [r] = (await (await db()).select().from(bookings)).filter((x) => x.id === b.id);
    expect(r.status).toBe("cancelled");
    expect(toCustomer(b.customer.email).map((m) => m.subject)).toEqual([expect.stringContaining("Booking cancelled")]);
  });
});

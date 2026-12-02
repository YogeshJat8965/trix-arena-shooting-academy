import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingError } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * Bookings the owner adds by hand on the owner page (walk-in, phone, franchise): they
 * take a lane, show what's paid / due, and send no emails.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
  process.env.OWNER_KEY = "desk-test-key";
  process.env.BOOKING_SECRET = "desk-test-secret";
  for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "RESEND_API_KEY"])
    delete process.env[k];
  return { sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email) => {
    sent.push(m);
  },
}));

import {
  collectBalance,
  createDeskBooking,
  getAvailability,
  holdBooking,
  ownerBookings,
  ownerSlots,
} from "@/server/booking/service";
import { bookingEventText } from "@/server/booking/effects";
import { db } from "@/server/db";
import { bookings, ownerAuth } from "@/server/db/schema";
import { env } from "@/server/env";
import { ownerForgot, ownerReset } from "@/server/owner-auth";
import { migrateTestDb } from "./pg";

const KEY = "desk-test-key";
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const DATE = "2026-12-03";
let S = "";

const entry = (over: Record<string, unknown> = {}) => ({
  key: KEY,
  packageId: "solo-shooter",
  date: DATE,
  start: "15:00",
  name: "Walk-in Ravi",
  phone: "",
  email: "",
  note: "",
  price: 1999,
  paid: 0,
  paidVia: null,
  ...over,
});
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? `${e.code}: ${e.message}` : `crash: ${e}`),
  );
const lanesLeft = async (start = "15:00", date = DATE) =>
  (await getAvailability(T0)).find((d) => d.date === date)!.slots.find((s) => s.start === start)!.lanesLeft;

beforeAll(migrateTestDb);
beforeEach(async () => {
  const d = await db();
  await d.delete(bookings);
  await d.delete(ownerAuth);
  sent.length = 0;
  await ownerForgot(KEY, T0);
  const token = decodeURIComponent(sent.at(-1)!.text!.match(/reset=([^\s]+)/)![1]);
  S = (await ownerReset(KEY, token, "DeskOwner2026", T0)).session;
  sent.length = 0;
});

describe("desk entries (owner adds a booking)", () => {
  it("unpaid walk-in: takes a lane, whole price due, no emails, marked DESK in the calendar", async () => {
    const b = await createDeskBooking(entry({ note: "Walk-in" }), S, T0);
    expect(b).toMatchObject({
      status: "confirmed",
      source: "desk",
      paidVia: null,
      total: 1999,
      paid: 0,
      due: 1999,
      note: "Walk-in",
      phone: "",
      email: "",
    });
    expect(await lanesLeft()).toBe(3);
    expect(sent).toHaveLength(0);
    const [row] = await (await db()).select().from(bookings);
    const ev = bookingEventText(row, env());
    expect(ev.title).toMatch(/^DESK · Solo Shooter · Walk-in Ravi · TRX-\w{4} · DUE ₹1,999$/);
    expect(ev.description).toContain("Nothing paid yet");
    expect(ev.description).toContain("Note: Walk-in");
  });

  it("paid in full by cash, a franchise rate, and part-paid online with the rest collected later", async () => {
    const cash = await createDeskBooking(entry({ paid: 1999, paidVia: "cash" }), S, T0);
    expect(cash).toMatchObject({ paidVia: "cash", paid: 1999, due: 0 });

    const franchise = await createDeskBooking(
      entry({
        start: "16:00",
        packageId: "couple-date",
        price: 2500,
        paid: 2500,
        paidVia: "online",
        note: "Franchise: Skyline",
      }),
      S,
      T0,
    );
    expect(franchise).toMatchObject({ packageName: "Couple Date", total: 2500, paidVia: "online", due: 0, people: 2 });

    const part = await createDeskBooking(
      entry({
        start: "17:00",
        name: "Phone booking",
        phone: "98765 43210",
        email: "Guest@Example.com",
        paid: 500,
        paidVia: "online",
      }),
      S,
      T0,
    );
    expect(part).toMatchObject({ phone: "9876543210", email: "guest@example.com", paid: 500, due: 1499 });
    expect(await collectBalance({ key: KEY, bookingId: part.id, method: "cash" }, S, T0)).toMatchObject({
      due: 0,
      balanceMethod: "cash",
    });
    expect(sent).toHaveLength(0); // even with an email address: desk entries don't email
  });

  it("never overbooks: website bookings and desk entries share the 4 lanes", async () => {
    await holdBooking(
      {
        packageId: "solo-shooter",
        date: DATE,
        start: "15:00",
        customer: { name: "Online One", phone: "9876543210", email: "o@x.com" },
        consent: true,
      },
      { now: T0 },
    );
    for (let i = 0; i < 3; i++) expect(await outcome(createDeskBooking(entry(), S, T0))).toBe("ok");
    expect(await outcome(createDeskBooking(entry(), S, T0))).toMatch(/^slot_full/);
    expect(await lanesLeft()).toBe(0);
    const slots = await ownerSlots(KEY, S, DATE, T0);
    expect(slots.slots.find((s) => s.start === "15:00")!.lanesLeft).toBe(0);
    expect(slots.slots.find((s) => s.start === "16:00")!.lanesLeft).toBe(4);
  });

  it("dates: today (even a slot that already started) up to a year ahead; not the past", async () => {
    const lateToday = new Date("2026-12-01T12:00:00Z"); // 5:30 PM IST
    expect(await outcome(createDeskBooking(entry({ date: "2026-12-01", start: "15:00" }), S, lateToday))).toBe("ok");
    expect((await ownerSlots(KEY, S, "2026-12-01", lateToday)).slots[0].lanesLeft).toBe(4); // noon still listed
    expect(await outcome(createDeskBooking(entry({ date: "2026-11-30" }), S, lateToday))).toMatch(/^invalid/);
    expect(await outcome(createDeskBooking(entry({ date: "2027-12-01" }), S, lateToday))).toBe("ok"); // day 365
    expect(await outcome(createDeskBooking(entry({ date: "2027-12-02" }), S, lateToday))).toMatch(/^invalid/);
    expect(await outcome(createDeskBooking(entry({ start: "09:00" }), S, T0))).toMatch(/^invalid/);
  });

  it("checks what's typed", async () => {
    const bad = async (over: Record<string, unknown>) => outcome(createDeskBooking(entry(over), S, T0));
    expect(await bad({ paid: 2500 })).toContain("more than the price");
    expect(await bad({ paid: 500, paidVia: null })).toContain("Cash / Online");
    expect(await bad({ paid: 0, paidVia: "cash" })).toContain("Cash / Online");
    expect(await bad({ phone: "12345" })).toContain("10-digit");
    expect(await bad({ email: "nope" })).toContain("valid email");
    expect(await bad({ name: "A" })).toContain("name");
    expect(await bad({ price: -1 })).toContain("negative");
    expect(await bad({ packageId: "vip" })).toContain("package");
  });

  it("needs the owner login, and shows up in the owner list", async () => {
    expect(await outcome(createDeskBooking(entry(), "", T0))).toMatch(/^unauthorized/);
    expect(await outcome(createDeskBooking({ ...entry(), key: "wrong" }, S, T0))).toMatch(/^invalid/);
    expect(await outcome(ownerSlots(KEY, "", DATE, T0))).toMatch(/^unauthorized/);
    const b = await createDeskBooking(entry({ note: "Franchise: Skyline" }), S, T0);
    const [listed] = await ownerBookings(KEY, S, T0);
    expect(listed).toMatchObject({ id: b.id, source: "desk", note: "Franchise: Skyline", due: 1999 });
  });

  it("several lanes for several hours: 3 lanes × 3 hours at 1 PM takes 1–4 PM, checked hour by hour", async () => {
    const group = await createDeskBooking(
      entry({ start: "13:00", lanes: 3, hours: 3, price: 15000, note: "Corporate group" }),
      S,
      T0,
    );
    expect(group).toMatchObject({ lanes: 3, hours: 3, start: "13:00", end: "16:00", total: 15000, due: 15000 });
    for (const t of ["13:00", "14:00", "15:00"]) expect(await lanesLeft(t)).toBe(1);
    expect(await lanesLeft("16:00")).toBe(4);

    // a website booking still gets the last lane at 2 PM; then 2 PM is full
    const web = (start: string) =>
      holdBooking(
        {
          packageId: "solo-shooter",
          date: DATE,
          start,
          customer: { name: "Web Guest", phone: "9876543210", email: "w@x.com" },
          consent: true,
        },
        { now: T0 },
      );
    expect(await outcome(web("14:00"))).toBe("ok");
    expect(await outcome(web("14:00"))).toMatch(/^slot_full/);

    // the desk can't squeeze in more than what's free in every hour of its span
    expect(await outcome(createDeskBooking(entry({ start: "12:00", lanes: 2, hours: 2 }), S, T0))).toContain(
      "Only 1 lane free at 1 PM",
    );
    expect(await outcome(createDeskBooking(entry({ start: "13:00", lanes: 1, hours: 2 }), S, T0))).toContain(
      "2 PM is full", // 1 PM has a lane, but the website took 2 PM's last one
    );
    expect(await outcome(createDeskBooking(entry({ start: "13:00", lanes: 1 }), S, T0))).toBe("ok"); // 1 PM's last lane
    expect(await outcome(createDeskBooking(entry({ start: "14:00", lanes: 1 }), S, T0))).toContain("2 PM is full");
    expect(await outcome(createDeskBooking(entry({ start: "20:00", hours: 2 }), S, T0))).toContain("past closing");
    expect(await outcome(createDeskBooking(entry({ lanes: 5 }), S, T0))).toContain("At most 4 lanes");

    const [row] = (await (await db()).select().from(bookings)).filter((r) => r.id === group.id);
    expect(bookingEventText(row, env()).title).toMatch(/^DESK · 3 lanes · Solo Shooter/);
    expect(bookingEventText(row, env()).description).toContain("3 lanes · 1 PM – 4 PM");
  });
});

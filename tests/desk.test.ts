import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOKING } from "@/lib/booking/config";
import { BookingError } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * Bookings added by hand on the owner page (walk-in, phone, franchise, a group): they take
 * their lanes, show what's paid / due, and email the customer and the owner like a website
 * booking. The owner can name a custom package, and cancel any booking (warning + password).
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
  cancelBooking,
  collectBalance,
  confirmBooking,
  createDeskBooking,
  getAvailability,
  holdBooking,
  ownerActivity,
  ownerBookings,
  ownerSlots,
} from "@/server/booking/service";
import { bookingEventText } from "@/server/booking/effects";
import { db } from "@/server/db";
import { activity, bookings, ownerAuth } from "@/server/db/schema";
import { env } from "@/server/env";
import { ownerForgot, ownerReset } from "@/server/owner-auth";
import { migrateTestDb } from "./pg";

const KEY = "desk-test-key";
const L = BOOKING.lanes;
const PW = "DeskOwner2026";
const OWNER_MAIL = "owner@trix.test";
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
  email: "ravi@example.com",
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
const toCustomer = (email = "ravi@example.com") => sent.filter((m) => m.to === email);
const toOwner = () => sent.filter((m) => Array.isArray(m.to) && m.to.includes(OWNER_MAIL));
const cancel = (bookingId: string, password = PW, now = T0, session = S) =>
  cancelBooking({ key: KEY, bookingId, password }, session, now);
const lanesLeft = async (start = "15:00", date = DATE) =>
  (await getAvailability(T0)).find((d) => d.date === date)!.slots.find((s) => s.start === start)!.lanesLeft;

beforeAll(migrateTestDb);
beforeEach(async () => {
  const d = await db();
  await d.delete(bookings);
  await d.delete(ownerAuth);
  await d.delete(activity);
  sent.length = 0;
  await ownerForgot(KEY, T0);
  const token = decodeURIComponent(sent.at(-1)!.text!.match(/reset=([^\s]+)/)![1]);
  S = (await ownerReset(KEY, token, PW, T0)).session;
  sent.length = 0;
});

describe("desk entries (added on the owner page)", () => {
  it("unpaid walk-in: takes a lane, whole price due, DESK in the calendar, emails like a website booking", async () => {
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
      email: "ravi@example.com",
      canCancel: true,
    });
    expect(await lanesLeft()).toBe(L - 1);
    const [row] = await (await db()).select().from(bookings);
    const ev = bookingEventText(row, env());
    expect(ev.title).toMatch(/^DESK · Solo Shooter · Walk-in Ravi · TRX-\w{4} · DUE ₹1,999$/);
    expect(ev.description).toContain("Nothing paid yet");
    expect(ev.description).toContain("Note: Walk-in");

    // the customer: the same confirmation (Range Pass, .ics), the whole price at the counter
    const [mail] = toCustomer();
    expect(mail.subject).toBe(`Lane booked: Solo Shooter, Thu, 3 Dec, 3 PM · ${b.code}`);
    expect(mail.text).toContain("To pay at the counter: ₹1,999 (cash / UPI / card)");
    expect(mail.text).not.toContain("non-refundable"); // that's for online advances
    expect(mail.text).not.toMatch(/^Paid:/m);
    expect(mail.attachments?.[0].filename).toBe(`trix-arena-${b.code}.ics`);
    // the owner: an alert naming who added it; no customer WhatsApp button without a number
    const [alert] = toOwner();
    expect(alert.subject).toBe("New desk booking · Thu, 3 Dec, 3 PM · Solo Shooter · ₹1,999 due");
    expect(alert.text).toContain(`New desk booking · added by Owner: ${b.code}`);
    expect(alert.text).not.toContain("WhatsApp the customer");
    expect(alert.text).toContain("Share to your group");
    expect(sent).toHaveLength(2);
  });

  it("paid in full by cash, a franchise rate, and part-paid online with the rest collected later", async () => {
    const cash = await createDeskBooking(entry({ paid: 1999, paidVia: "cash" }), S, T0);
    expect(cash).toMatchObject({ paidVia: "cash", paid: 1999, due: 0 });
    expect(toCustomer()[0].text).toContain("Paid: ₹1,999");
    expect(toCustomer()[0].text).not.toContain("To pay at the counter");
    expect(toOwner()[0].subject).toContain("₹1,999 paid");

    const franchise = await createDeskBooking(
      entry({
        start: "16:00",
        packageId: "couple-date",
        lanes: 2, // one pair: a lane each
        price: 2500,
        paid: 2500,
        paidVia: "online",
        note: "Franchise: Skyline",
        email: "skyline@example.com",
      }),
      S,
      T0,
    );
    expect(franchise).toMatchObject({ packageName: "Couple Date", total: 2500, paidVia: "online", due: 0, people: 2 });

    sent.length = 0;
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
    const [mail] = toCustomer("guest@example.com");
    expect(mail.text).toContain("Paid: ₹500");
    expect(mail.text).toContain("To pay at the counter: ₹1,499");
    const [alert] = toOwner();
    expect(alert.subject).toContain("₹500 paid, ₹1,499 due");
    expect(alert.text).toContain("WhatsApp the customer: https://wa.me/919876543210?text=");
    expect(decodeURIComponent(alert.text.split("text=")[1])).toContain("Paid ₹500 · ₹1,499 to pay at the counter");
    expect(await collectBalance({ key: KEY, bookingId: part.id, method: "cash" }, S, T0)).toMatchObject({
      due: 0,
      balanceMethod: "cash",
    });
  });

  it(`never overbooks: website bookings and desk entries share the ${BOOKING.lanes} lanes`, async () => {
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
    for (let i = 0; i < L - 1; i++) expect(await outcome(createDeskBooking(entry(), S, T0))).toBe("ok");
    expect(await outcome(createDeskBooking(entry(), S, T0))).toMatch(/^slot_full/);
    expect(await lanesLeft()).toBe(0);
    const slots = await ownerSlots(KEY, S, DATE, T0);
    expect(slots.slots.find((s) => s.start === "15:00")!.lanesLeft).toBe(0);
    expect(slots.slots.find((s) => s.start === "16:00")!.lanesLeft).toBe(L);
  });

  it("dates: today (even a slot that already started) up to a year ahead; not the past", async () => {
    const lateToday = new Date("2026-12-01T12:00:00Z"); // 5:30 PM IST
    expect(await outcome(createDeskBooking(entry({ date: "2026-12-01", start: "15:00" }), S, lateToday))).toBe("ok");
    expect((await ownerSlots(KEY, S, "2026-12-01", lateToday)).slots[0].lanesLeft).toBe(L); // noon still listed
    expect(await outcome(createDeskBooking(entry({ date: "2026-11-30" }), S, lateToday))).toMatch(/^invalid/);
    expect(await outcome(createDeskBooking(entry({ date: "2027-11-30" }), S, lateToday))).toBe("ok"); // day 365
    expect(await outcome(createDeskBooking(entry({ date: "2027-12-01" }), S, lateToday))).toMatch(/^invalid/);
    expect(await outcome(createDeskBooking(entry({ start: "09:00" }), S, T0))).toMatch(/^invalid/);
  });

  it("checks what's typed: email required, prices in whole rupees only", async () => {
    const bad = async (over: Record<string, unknown>) => outcome(createDeskBooking(entry(over), S, T0));
    expect(await bad({ paid: 2500 })).toContain("more than the price");
    expect(await bad({ paid: 500, paidVia: null })).toContain("Cash / Online");
    expect(await bad({ paid: 0, paidVia: "cash" })).toContain("Cash / Online");
    expect(await bad({ phone: "12345" })).toContain("10-digit");
    expect(await bad({ email: "" })).toContain("Enter the customer's email");
    expect(await bad({ email: "   " })).toContain("Enter the customer's email");
    expect(await bad({ email: undefined })).toContain("Enter the customer's email");
    expect(await bad({ email: "nope" })).toContain("valid email");
    expect(await bad({ name: "A" })).toContain("name");
    expect(await bad({ price: -1 })).toContain("negative");
    expect(await bad({ price: "abc" })).toContain("numbers only");
    expect(await bad({ price: "1999" })).toContain("numbers only"); // a number, not text
    expect(await bad({ price: 1999.5 })).toContain("whole rupees");
    expect(await bad({ price: null })).toContain("numbers only");
    expect(await bad({ price: 5_000_000 })).toContain("too high");
    expect(await bad({ paid: "5e2", paidVia: "cash" })).toContain("numbers only");
    expect(await bad({ packageId: "vip" })).toContain("package");
    expect(await bad({ packageId: "custom" })).toContain("Type the package name");
    expect(await bad({ packageId: "custom", packageName: " A " })).toContain("Type the package name");
    expect(await bad({ lanes: L + 1 })).toContain(`At most ${L} lanes`);
    expect(sent).toHaveLength(0);
    expect(await lanesLeft()).toBe(L);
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
    for (const t of ["13:00", "14:00", "15:00"]) expect(await lanesLeft(t)).toBe(L - 3);
    expect(await lanesLeft("16:00")).toBe(L);
    const [mail] = toCustomer();
    expect(mail.subject).toContain("Lanes booked: Solo Shooter");
    expect(mail.text).toContain("When: Thursday, 3 December, 1 PM – 4 PM");
    expect(mail.text).toContain("Lanes: 3");
    expect(mail.text).toContain("pellets per lane, per hour");

    // fill 2 PM down to its last lane, then a website booking takes it
    for (let i = 0; i < L - 4; i++) await createDeskBooking(entry({ start: "14:00" }), S, T0);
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
    expect(await outcome(createDeskBooking(entry({ start: "12:00", lanes: L - 2, hours: 2 }), S, T0))).toContain(
      `Only ${L - 3} lanes free at 1 PM`,
    );
    expect(await outcome(createDeskBooking(entry({ start: "13:00", lanes: 1, hours: 2 }), S, T0))).toContain(
      "2 PM is full", // 1 PM has lanes, but 2 PM is gone
    );
    expect(await outcome(createDeskBooking(entry({ start: "13:00", lanes: 1 }), S, T0))).toBe("ok");
    expect(await outcome(createDeskBooking(entry({ start: "20:00", hours: 2 }), S, T0))).toContain("past closing");

    const [row] = (await (await db()).select().from(bookings)).filter((r) => r.id === group.id);
    expect(bookingEventText(row, env()).title).toMatch(/^DESK · 3 lanes · Solo Shooter/);
    expect(bookingEventText(row, env()).description).toContain("3 lanes · 1 PM – 4 PM");
  });

  it("all 7 lanes for the evening: a whole-range booking", async () => {
    const all = await createDeskBooking(
      entry({ start: "18:00", lanes: L, hours: 3, price: 1999 * L * 3, paid: 10000, paidVia: "online" }),
      S,
      T0,
    );
    expect(all).toMatchObject({ lanes: L, hours: 3, end: "21:00", due: 1999 * L * 3 - 10000 });
    for (const t of ["18:00", "19:00", "20:00"]) expect(await lanesLeft(t)).toBe(0);
    expect(await lanesLeft("17:00")).toBe(L);
  });

  it("a custom package (owner): its own name and price, everywhere", async () => {
    const b = await createDeskBooking(
      entry({
        packageId: "custom",
        packageName: "  Birthday party  ",
        lanes: 2,
        hours: 2,
        price: 6000,
        paid: 2000,
        paidVia: "cash",
      }),
      S,
      T0,
    );
    expect(b).toMatchObject({ packageName: "Birthday party", total: 6000, paid: 2000, due: 4000, lanes: 2 });
    const [row] = await (await db()).select().from(bookings);
    expect(row).toMatchObject({ packageId: "custom", packageName: "Birthday party", people: 1 });
    expect(bookingEventText(row, env()).title).toMatch(/^DESK · 2 lanes · Birthday party · Walk-in Ravi/);
    const [mail] = toCustomer();
    expect(mail.subject).toContain("Lanes booked: Birthday party");
    expect(mail.text).toContain("Birthday party: Walk-in Ravi");
    expect(mail.text).not.toContain("Loadout"); // no package, no loadout
    expect(toOwner()[0].subject).toContain("Birthday party · 2 lanes · ₹2,000 paid, ₹4,000 due");
    // a custom price is the owner's: it isn't checked against any package
    expect(
      await outcome(
        createDeskBooking(entry({ start: "17:00", packageId: "custom", packageName: "School group", price: 0 }), S, T0),
      ),
    ).toBe("ok");
  });

  it("a retry after a dropped connection doesn't book twice", async () => {
    const requestId = "4b1f6c1e-6a2f-4a53-9a3e-2d2e0c1a9f11";
    const first = await createDeskBooking(entry({ requestId }), S, T0);
    const again = await createDeskBooking(entry({ requestId }), S, T0);
    expect(again.id).toBe(first.id);
    expect(await (await db()).select().from(bookings)).toHaveLength(1);
    expect(sent).toHaveLength(2); // one confirmation, one alert
    expect((await (await db()).select().from(activity)).filter((a) => a.action === "desk_booking")).toHaveLength(1);
    // a new form (new id) is a new booking
    expect((await createDeskBooking(entry({ requestId: "another-attempt-1" }), S, T0)).id).not.toBe(first.id);
  });
});

describe("cancelling (owner only: warning, then the password)", () => {
  it("frees the lanes, emails the customer, names who cancelled; the wrong password changes nothing", async () => {
    const b = await createDeskBooking(entry({ lanes: 2, paid: 500, paidVia: "cash", price: 3998 }), S, T0);
    expect(await lanesLeft()).toBe(L - 2);
    sent.length = 0;

    expect(await outcome(cancel(b.id, "wrong-password"))).toBe("invalid: Wrong password. Nothing was cancelled.");
    expect(await outcome(cancel(b.id, ""))).toBe("invalid: Enter your password to confirm.");
    expect(await outcome(cancel(b.id, PW, T0, ""))).toMatch(/^unauthorized/);
    expect(await outcome(cancelBooking({ key: "wrong", bookingId: b.id, password: PW }, S, T0))).toMatch(/^invalid/);
    expect(await lanesLeft()).toBe(L - 2);
    expect(sent).toHaveLength(0);

    const c = await cancel(b.id, PW, new Date(T0.getTime() + 60_000));
    expect(c).toMatchObject({ status: "cancelled", cancelledBy: "Owner", canCancel: false, due: 0 });
    expect(c.cancelledAt).toBe(new Date(T0.getTime() + 60_000).toISOString());
    expect(await lanesLeft()).toBe(L); // free again on the website
    const [mail] = toCustomer();
    expect(mail.subject).toBe(`Booking cancelled: Solo Shooter, Thu, 3 Dec, 3 PM · ${b.code}`);
    expect(mail.text).toContain("We'll be in touch about the ₹500 you paid.");

    // cancelling again (another device) changes nothing and emails nobody
    expect(await cancel(b.id)).toMatchObject({ status: "cancelled" });
    expect(sent).toHaveLength(1);
    // no money can be taken on a cancelled booking
    expect(await outcome(collectBalance({ key: KEY, bookingId: b.id, method: "cash" }, S, T0))).toContain(
      "Only confirmed bookings",
    );
    // the Activity tab has it
    const log = await ownerActivity(KEY, S, { days: 7 }, T0);
    expect(log.entries.find((e) => e.action === "cancel")).toMatchObject({
      actorName: "Owner",
      bookingCode: b.code,
      amount: 500,
    });
    // and the list shows it cancelled
    const listed = (await ownerBookings(KEY, S, T0)).find((x) => x.id === b.id)!;
    expect(listed).toMatchObject({ status: "cancelled", cancelledBy: "Owner" });
  });

  it("website bookings too; two devices at once cancel it once; a past slot gets no email", async () => {
    const h = await holdBooking(
      {
        packageId: "solo-shooter",
        date: DATE,
        start: "15:00",
        customer: { name: "Online One", phone: "9876543210", email: "o@x.com" },
        consent: true,
      },
      { now: T0 },
    );
    expect(await outcome(cancel(h.bookingId))).toBe("invalid: Only confirmed bookings can be cancelled."); // still a hold
    await confirmBooking(
      { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: "pay_mock_1", signature: "mock" } },
      T0,
    );
    expect(await lanesLeft()).toBe(L - 1);
    sent.length = 0;
    const both = await Promise.all([cancel(h.bookingId), cancel(h.bookingId)]);
    expect(both.every((x) => x.status === "cancelled")).toBe(true);
    expect(toCustomer("o@x.com").map((m) => m.subject)).toEqual([expect.stringContaining("Booking cancelled")]);
    expect((await (await db()).select().from(activity)).filter((a) => a.action === "cancel")).toHaveLength(1);
    expect(await lanesLeft()).toBe(L);

    // a booking whose time has passed: cancelled quietly (tidying up), no email
    const old = await createDeskBooking(entry({ date: "2026-12-01", start: "12:00" }), S, T0);
    sent.length = 0;
    const later = new Date("2026-12-01T12:00:00Z"); // 5:30 PM IST, after noon
    expect(await cancel(old.id, PW, later)).toMatchObject({ status: "cancelled" });
    expect(sent).toHaveLength(0);
  });
});

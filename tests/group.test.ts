import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOKING, advanceChoices } from "@/lib/booking/config";
import { batchesLabel, fitAt, groupPlan, planFor, priceFor } from "@/lib/booking/plan";
import { BookingError, type DayAvailability, type HoldResponse } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * One lane per shooter: the duo packages take 2 lanes, and the Group package (₹1,500 per
 * person, 3–21 people) takes one per person, in equal batches back to back when there are
 * more people than lanes. Same rules on the website, the owner page and the server.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
  process.env.OWNER_KEY = "group-test-key";
  process.env.BOOKING_SECRET = "group-test-secret";
  for (const k of [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    "RESEND_API_KEY",
    "NEXT_PUBLIC_BOOKINGS",
  ])
    delete process.env[k];
  return { sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email) => {
    sent.push(m);
  },
}));

import { PACKAGES } from "@/content/packages";
import {
  confirmBooking,
  createDeskBooking,
  getAvailability,
  holdBooking,
  ownerBookings,
} from "@/server/booking/service";
import { bookingEventText } from "@/server/booking/effects";
import { db } from "@/server/db";
import { activity, bookings, ownerAuth, staff } from "@/server/db/schema";
import { env } from "@/server/env";
import { acceptInvite, ownerForgot, ownerReset, staffAdd } from "@/server/owner-auth";
import { migrateTestDb } from "./pg";

const L = BOOKING.lanes;
const KEY = "group-test-key";
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const DATE = "2026-12-03";
const GROUP = PACKAGES.find((p) => p.id === "group")!;

let n = 0;
const hold = (over: { packageId?: string; start?: string; people?: number; advance?: number } = {}, now = T0) => {
  n++;
  return holdBooking(
    {
      packageId: "group",
      date: DATE,
      start: "15:00",
      customer: { name: `Lead ${n}`, phone: "9876543210", email: `lead${n}@example.com` },
      consent: true,
      ...over,
    },
    { now },
  );
};
const pay = (h: HoldResponse, now = at(1)) =>
  confirmBooking(
    { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: `pay_mock_${n}`, signature: "mock" } },
    now,
  );
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? `${e.code}: ${e.message}` : `crash: ${e}`),
  );
const free = async (start: string) =>
  (await getAvailability(T0)).find((d) => d.date === DATE)!.slots.find((s) => s.start === start)!.lanesLeft;

beforeAll(migrateTestDb);
beforeEach(async () => {
  await (await db()).delete(bookings);
  sent.length = 0;
});
afterAll(async () => {
  // leave nothing behind for other test files (they share the database on Postgres)
  for (const t of [bookings, ownerAuth, staff, activity]) await (await db()).delete(t);
});

describe("the plan (shared by the site, the owner page and the server)", () => {
  it("one lane each; more people than lanes go in equal batches", () => {
    expect(planFor({ format: "solo", people: 1 })).toEqual({ people: 1, lanes: 1, hours: 1 });
    expect(planFor({ format: "duo", people: 2 })).toEqual({ people: 2, lanes: 2, hours: 1 });
    const g = (people: number) => groupPlan(people);
    expect([2, 5, 7].map((p) => g(p))).toEqual([
      { people: 2, lanes: 2, hours: 1 },
      { people: 5, lanes: 5, hours: 1 },
      { people: 7, lanes: 7, hours: 1 },
    ]);
    expect(g(8)).toEqual({ people: 8, lanes: 4, hours: 2 });
    expect(g(10)).toEqual({ people: 10, lanes: 5, hours: 2 });
    expect(g(15)).toEqual({ people: 15, lanes: 5, hours: 3 });
    expect(g(21)).toEqual({ people: 21, lanes: 7, hours: 3 });
    expect(batchesLabel(g(10))).toBe("2 batches of 5");
    expect(batchesLabel(g(9))).toBe("batches of 5 and 4");
    expect(batchesLabel(g(7))).toBe("all together");
    expect(priceFor(GROUP, 10)).toBe(15_000);
    expect(advanceChoices(15_000, 10)).toEqual([5_000]); // ₹500 per person
    expect(advanceChoices(3_200)).toEqual([500, 1_000]); // the others: unchanged
  });

  it("a time fits only if every hour it covers has the lanes", () => {
    const day: DayAvailability = {
      date: DATE,
      closed: false,
      slots: ["15:00", "16:00", "17:00", "20:00"].map((start, i) => ({
        start,
        lanesLeft: [5, 3, 1, 7][i],
        status: "open" as const,
      })),
    };
    expect(fitAt(day, "15:00", { lanes: 5, hours: 1 })).toEqual({ ok: true });
    expect(fitAt(day, "15:00", { lanes: 5, hours: 2 })).toEqual({ ok: false, why: "short", at: "16:00", free: 3 });
    expect(fitAt(day, "17:00", { lanes: 2, hours: 1 })).toEqual({ ok: false, why: "short", at: "17:00", free: 1 });
    expect(fitAt(day, "20:00", { lanes: 2, hours: 2 })).toEqual({ ok: false, why: "closing" });
  });
});

describe("duo packages take 2 lanes", () => {
  it("a couple takes 2; with 1 lane left it can't book, and says why", async () => {
    const h = await hold({ packageId: "couple-date" });
    expect(await free("15:00")).toBe(L - 2);
    const b = await pay(h);
    expect(b).toMatchObject({ lanes: 2, people: 2, total: 3200 });
    // fill up to the last lane with solo bookings
    for (let i = 0; i < L - 3; i++) await hold({ packageId: "solo-shooter" });
    expect(await free("15:00")).toBe(1);
    expect(await outcome(hold({ packageId: "bro-code" }))).toBe(
      "slot_full: Only 1 lane is free at 3 PM. Bro Code needs 2, one for each of you. Pick another time.",
    );
    expect(await outcome(hold({ packageId: "solo-shooter" }))).toBe("ok"); // a solo still fits
  });
});

describe("the Group package", () => {
  it("5 people: 5 lanes for an hour, ₹1,500 each, ₹500 each as advance", async () => {
    const h = await hold({ people: 5 });
    expect(h).toMatchObject({ amount: 750_000, total: 750_000 });
    expect(await free("15:00")).toBe(L - 5);
    expect(await free("16:00")).toBe(L);
    const adv = await hold({ start: "17:00", people: 5, advance: 2_500 });
    expect(adv).toMatchObject({ amount: 250_000, total: 750_000, advance: 2_500 });
    const b = await pay(adv);
    expect(b).toMatchObject({
      people: 5,
      lanes: 5,
      start: "17:00",
      end: "18:00",
      amount: 2_500,
      total: 7_500,
      due: 5_000,
    });
    // the email says who's coming and what's left
    const mail = sent.find((m) => m.to === b.customer.email)!;
    expect(mail.subject).toContain("Lanes booked: Group");
    expect(mail.text).toContain("Group: 5 people · 5 lanes");
    expect(mail.text).toContain("pellets per person");
    expect(mail.text).toContain("To pay at the counter: ₹5,000");
    expect(mail.text).toContain("Loadout: 4 guns · 36 pellets per person");
    const alert = sent.find((m) => Array.isArray(m.to))!;
    expect(alert.subject).toContain("Group · 5 people");
    expect(alert.html).toContain("Group (5 people)");
    expect(alert.text).toContain("Group: Lead");
  });

  it("10 people: 2 batches of 5, back to back (5 lanes for 2 hours); both hours must have them", async () => {
    const h = await hold({ people: 10 });
    const b = await pay(h);
    expect(b).toMatchObject({ people: 10, lanes: 5, start: "15:00", end: "17:00", total: 15_000 });
    expect([await free("15:00"), await free("16:00"), await free("17:00")]).toEqual([L - 5, L - 5, L]);
    const [row] = await (await db()).select().from(bookings);
    expect(bookingEventText(row, env()).title).toMatch(/^\[TEST\] Group · 10 people · 5 lanes · Lead \d+ · TRX-/);
    expect(bookingEventText(row, env()).description).toContain("10 people · 5 lanes · 2 batches of 5, back to back");

    // another group of 10 at 2 PM needs 5 lanes at 2 PM and 3 PM: 3 PM has only 2 left
    expect(await outcome(hold({ start: "14:00", people: 10 }))).toBe(
      "slot_full: Only 2 lanes are free at 3 PM; your group needs 5 in each hour. Pick another time.",
    );
    expect(await outcome(hold({ start: "17:00", people: 10 }))).toBe("ok"); // 5–7 PM is clear
  });

  it("3 to 21 people online (1 is Solo, 2 a duo); bigger groups call. Batches can't run past closing", async () => {
    expect(await outcome(hold({ people: 1 }))).toMatch(/^invalid: For the Group package, pick 3 to 21 people/);
    expect(await outcome(hold({ people: 2 }))).toMatch(/^invalid: For the Group package, pick 3 to 21 people/);
    expect(await outcome(hold({ people: 3 }))).toBe("ok");
    await (await db()).delete(bookings);
    expect(await outcome(hold({ people: 22 }))).toMatch(/Bigger groups: call or WhatsApp us\.$/);
    expect(await outcome(hold({}))).toMatch(/^invalid: For the Group package/); // people missing
    expect(await outcome(hold({ start: "19:00", people: 21 }))).toBe(
      "invalid: 3 batches from 7 PM run past closing (9 PM). Pick an earlier time.",
    );
    expect(await outcome(hold({ start: "18:00", people: 21 }))).toBe("ok"); // 6–9 PM, all 7 lanes
    expect([await free("18:00"), await free("19:00"), await free("20:00")]).toEqual([0, 0, 0]);
  });

  it("only the advance it offers: ₹500 per person", async () => {
    expect(await outcome(hold({ people: 4, advance: 500 }))).toBe("invalid: Pick one of the payment options.");
    expect(await outcome(hold({ people: 4, advance: 1_000 }))).toBe("invalid: Pick one of the payment options.");
    expect(await outcome(hold({ people: 4, advance: 2_000 }))).toBe("ok");
    // and people on other packages are ignored (a couple is always 2)
    const c = await hold({ packageId: "couple-date", people: 9, start: "16:00" });
    expect(c).toMatchObject({ total: 320_000 });
    expect(await free("16:00")).toBe(L - 2);
  });

  it("a late payment keeps the booking only if every hour still has the lanes", async () => {
    const late = await hold({ people: 10 }); // 3–5 PM, 5 lanes each hour
    // its hold runs out; others take 3 lanes at 4 PM meanwhile
    for (let i = 0; i < 3; i++) await hold({ packageId: "solo-shooter", start: "16:00" }, at(15));
    const res = await outcome(pay(late, at(16)));
    expect(res).toMatch(/^refunded/);
    const [row] = (await (await db()).select().from(bookings)).filter((r) => r.id === late.bookingId);
    expect(row.status).toBe("conflict");
  });
});

describe("the owner page: pairs and groups", () => {
  it("a duo by the pair, a group by the people (spread over the hours); a receptionist at list price", async () => {
    const d = await db();
    await d.delete(ownerAuth);
    await d.delete(staff);
    await ownerForgot(KEY, T0);
    const token = decodeURIComponent(sent.at(-1)!.text!.match(/reset=([^\s]+)/)![1]);
    const OWNER = (await ownerReset(KEY, token, "GroupOwner2026", T0)).session;
    const { link } = await staffAdd(KEY, OWNER, "Ramesh", T0);
    const R = (await acceptInvite(KEY, new URL(link).searchParams.get("invite")!, "RameshDesk2026", T0)).session;
    const desk = (over: Record<string, unknown>) => ({
      key: KEY,
      date: DATE,
      start: "13:00",
      name: "Desk guest",
      email: "desk@example.com",
      paid: 0,
      paidVia: null,
      ...over,
    });

    // a couple: 2 lanes per pair; an odd number of lanes is refused
    expect(await outcome(createDeskBooking(desk({ packageId: "couple-date", lanes: 3, price: 3200 }), OWNER, T0))).toBe(
      "invalid: Couple Date takes 2 lanes per pair. Pick 1, 2 or 3 pairs.",
    );
    const pairs = await createDeskBooking(desk({ packageId: "couple-date", lanes: 4, price: 6400 }), R, T0);
    expect(pairs).toMatchObject({ lanes: 4, people: 4, total: 6400 });
    expect(await outcome(createDeskBooking(desk({ packageId: "couple-date", lanes: 2, price: 3000 }), R, T0))).toBe(
      "invalid: Only the owner can change the price.",
    );

    // a group of 10 over 2 hours: 5 lanes; over 1 hour: too many for the range
    expect(
      await outcome(createDeskBooking(desk({ packageId: "group", people: 10, hours: 1, price: 15_000 }), OWNER, T0)),
    ).toBe("invalid: 10 people need at least 2 hours (7 lanes an hour). Pick more hours.");
    expect(
      await outcome(createDeskBooking(desk({ packageId: "group", start: "15:00", hours: 2, price: 4_500 }), OWNER, T0)),
    ).toMatch(/^invalid: Enter how many people/);
    const g = await createDeskBooking(
      desk({ packageId: "group", start: "15:00", people: 10, hours: 2, price: 15_000 }),
      R,
      T0,
    );
    expect(g).toMatchObject({ group: true, people: 10, lanes: 5, hours: 2, total: 15_000, createdBy: "Ramesh" });
    expect(
      await outcome(
        createDeskBooking(desk({ packageId: "group", start: "18:00", people: 4, hours: 1, price: 5_000 }), R, T0),
      ),
    ).toBe("invalid: Only the owner can change the price.");
    // the owner sees "Group · 10 people"
    expect((await ownerBookings(KEY, OWNER, T0)).find((b) => b.id === g.id)).toMatchObject({
      packageName: "Group",
      group: true,
      people: 10,
    });
    expect([await free("15:00"), await free("16:00")]).toEqual([L - 5, L - 5]);
  });
});

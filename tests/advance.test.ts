import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingError, type HoldResponse } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * Pay in full or an advance (₹500 / ₹1,000) online, the rest at the counter; the owner
 * page lists bookings from the database and records the balance when it's paid.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
  process.env.OWNER_KEY = "owner-test-key";
  for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "RESEND_API_KEY"])
    delete process.env[k];
  return { sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email) => {
    sent.push(m);
  },
}));

import { collectBalance, confirmBooking, holdBooking, ownerBookings } from "@/server/booking/service";
import { ownerForgot, ownerReset } from "@/server/owner-auth";
import { bookingEventText } from "@/server/booking/effects";
import { db } from "@/server/db";
import { migrateTestDb } from "./pg";
import { bookings } from "@/server/db/schema";
import { env } from "@/server/env";

const KEY = "owner-test-key";
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const DATE = "2026-12-03";

let n = 0;
const req = (advance?: number, start = "15:00") => {
  n++;
  return {
    packageId: "solo-shooter", // ₹1,999
    date: DATE,
    start,
    customer: { name: `Rahul ${n}`, phone: "9876543210", email: `r${n}@example.com` },
    consent: true as const,
    ...(advance !== undefined ? { advance } : {}),
  };
};
const pay = (h: HoldResponse) =>
  confirmBooking(
    { bookingId: h.bookingId, payment: { orderId: h.payment.orderId, paymentId: `pay_${n}`, signature: "mock" } },
    T0,
  );
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? e.code : `crash: ${e}`),
  );

beforeAll(migrateTestDb);
beforeEach(async () => {
  await (await db()).delete(bookings);
  sent.length = 0;
});

describe("advance payments", () => {
  it("full payment is the default; nothing is due", async () => {
    const h = await holdBooking(req(), { now: T0 });
    expect(h).toMatchObject({ amount: 199_900, total: 199_900 });
    expect(h.advance).toBeUndefined();
    const b = await pay(h);
    expect(b).toMatchObject({ amount: 1999, total: 1999, due: 0 });
    expect(sent[0].text).toContain("Paid: ₹1,999");
    expect(sent[0].text).not.toContain("counter:");
  });

  it("₹500 advance: pays 500 now, 1,499 is due at the counter, and everyone is told", async () => {
    const h = await holdBooking(req(500), { now: T0 });
    expect(h).toMatchObject({ amount: 50_000, total: 199_900, advance: 500 });
    const b = await pay(h);
    expect(b).toMatchObject({ amount: 500, total: 1999, due: 1499 });

    const [customer, owner] = sent;
    expect(customer.text).toContain("Paid: ₹500 advance");
    expect(customer.text).toContain("To pay at the counter: ₹1,499");
    expect(customer.text).toContain("non-refundable");
    expect(owner.subject).toContain("₹500 advance, ₹1,499 due");

    const [row] = await (await db()).select().from(bookings);
    expect(bookingEventText(row, env()).title).toMatch(/· DUE ₹1,499$/);
  });

  it("₹1,000 advance works too; any other amount, or an advance above the price, is refused", async () => {
    expect((await holdBooking(req(1000), { now: T0 })).amount).toBe(100_000);
    expect(await outcome(holdBooking(req(700), { now: T0 }))).toBe("invalid");
    expect(await outcome(holdBooking(req(0), { now: T0 }))).toBe("invalid");
  });

  it("the owner page lists bookings from the database and records the balance", async () => {
    const adv = await pay(await holdBooking(req(500, "15:00"), { now: T0 }));
    const full = await pay(await holdBooking(req(undefined, "16:00"), { now: T0 }));
    await holdBooking(req(500, "17:00"), { now: T0 }); // unpaid hold: not listed

    // owner logs in (first-time password through the emailed link)
    await ownerForgot(KEY, T0);
    const token = decodeURIComponent(sent.at(-1)!.text!.match(/reset=([^\s]+)/)![1]);
    const { session: S } = await ownerReset(KEY, token, "RangeOwner2026", T0);

    expect(await outcome(ownerBookings(KEY, "", T0))).toBe("unauthorized");
    let list = await ownerBookings(KEY, S, T0);
    expect(list.map((b) => b.code)).toEqual([adv.code, full.code]);
    expect(list[0]).toMatchObject({ status: "confirmed", total: 1999, paid: 500, due: 1499, balanceCollectedAt: null });
    expect(list[1]).toMatchObject({ paid: 1999, due: 0 });

    // Rahul pays the rest in cash at the counter
    const done = await collectBalance({ key: KEY, bookingId: adv.id, method: "cash" }, S, T0);
    expect(done).toMatchObject({ due: 0, balanceMethod: "cash", balanceCollectedAt: T0.toISOString() });
    const [row] = await (await db()).select().from(bookings).where(eq(bookings.id, adv.id));
    expect(row).toMatchObject({ balanceMethod: "cash" });
    expect(bookingEventText(row, env()).title).not.toContain("DUE");
    expect(bookingEventText(row, env()).description).toContain("Balance ₹1,499 paid at the counter (cash)");

    // tapped by mistake: undo
    expect(await collectBalance({ key: KEY, bookingId: adv.id, method: null }, S, T0)).toMatchObject({
      due: 1499,
      balanceMethod: null,
    });

    // nothing to collect on a booking paid in full; wrong key or method refused
    expect(await outcome(collectBalance({ key: KEY, bookingId: full.id, method: "online" }, S, T0))).toBe("invalid");
    expect(await outcome(collectBalance({ key: "nope", bookingId: adv.id, method: "cash" }, S, T0))).toBe("invalid");
    expect(await outcome(collectBalance({ key: KEY, bookingId: adv.id, method: "cheque" }, S, T0))).toBe("invalid");
    expect(await outcome(ownerBookings("wrong-key", S, T0))).toBe("invalid");
    expect(await outcome(collectBalance({ key: KEY, bookingId: adv.id, method: "cash" }, "", T0))).toBe("unauthorized");

    list = await ownerBookings(KEY, S, T0);
    expect(list[0].due).toBe(1499);
  });
});

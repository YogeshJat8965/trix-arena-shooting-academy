import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingError, type HoldResponse } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * Direct UPI (no gateway): QR → visitor enters the UTR → "pending" (lane held) → the
 * owner verifies or rejects. Same database setup as booking.test.ts.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
  process.env.UPI_ID = "trixarena@okaxis";
  process.env.UPI_NAME = "Trix Arena";
  process.env.OWNER_KEY = "owner-test-key";
  for (const k of [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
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

import { getAvailability, holdBooking, ownerAction, ownerBookings, submitUtr } from "@/server/booking/service";
import { db } from "@/server/db";
import { bookings } from "@/server/db/schema";

const KEY = "owner-test-key";
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const DATE = "2026-12-03";

let n = 0;
const req = (start = "15:00") => {
  n++;
  return {
    packageId: "solo-shooter",
    date: DATE,
    start,
    customer: { name: `Shooter ${n}`, phone: "9876543210", email: `u${n}@example.com` },
    consent: true as const,
  };
};
const utrOf = (i: number) => String(400000000000 + i);
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? e.code : `crash: ${e}`),
  );
const lanesLeft = async (now = T0, start = "15:00") =>
  (await getAvailability(now)).find((d) => d.date === DATE)!.slots.find((s) => s.start === start)!.lanesLeft;
const upi = (h: HoldResponse) => {
  if (h.payment.provider !== "upi") throw new Error("expected a UPI hold");
  return h.payment;
};

beforeAll(async () => {
  if (process.env.TEST_DATABASE_URL) {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(await db(), { migrationsFolder: "drizzle" });
  }
});
beforeEach(async () => {
  await (await db()).delete(bookings);
  sent.length = 0;
});

describe("direct UPI", () => {
  it("hold gives a 20-minute UPI QR with the exact amount and the booking code as note", async () => {
    const h = await holdBooking(req(), { now: T0 });
    const p = upi(h);
    expect(p.uri).toBe(`upi://pay?pa=trixarena@okaxis&pn=Trix%20Arena&am=1999.00&cu=INR&tn=${p.code}`);
    expect(p.code).toMatch(/^TRX-[A-Z2-9]{4}$/);
    expect(new Date(h.holdExpiresAt).getTime() - T0.getTime()).toBe(20 * 60_000);
  });

  it("UTR → pending (lane kept, owner alerted) → owner verifies → confirmed + customer email", async () => {
    const h = await holdBooking(req(), { now: T0 });
    const b = await submitUtr({ bookingId: h.bookingId, utr: "4312 3456 7890" }, at(4));
    expect(b.status).toBe("pending");
    expect(await lanesLeft(at(60))).toBe(3); // still held long after the hold time
    expect(sent.map((m) => m.subject)).toEqual([expect.stringContaining(`Verify UPI ₹1,999 · ${b.code}`)]);
    expect(sent[0].html).toContain("/owner/owner-test-key");

    const list = await ownerBookings(KEY, at(5));
    expect(list).toMatchObject([{ code: b.code, state: "pending", utr: "431234567890", amount: 1999 }]);

    await ownerAction({ key: KEY, bookingId: b.id, action: "verify" }, at(30));
    expect(sent).toHaveLength(2); // customer confirmation; no second owner alert
    expect(sent[1].to).toBe(b.customer.email);
    expect(sent[1].subject).toContain("Lane booked");
    expect((await ownerBookings(KEY, at(31)))[0].state).toBe("confirmed");
    expect(await lanesLeft(at(31))).toBe(3);
  });

  it("the same UTR can't be used twice, and a wrong-length UTR is refused", async () => {
    const a = await holdBooking(req(), { now: T0 });
    const b = await holdBooking(req(), { now: T0 });
    await submitUtr({ bookingId: a.bookingId, utr: utrOf(1) }, at(1));
    expect(await outcome(submitUtr({ bookingId: b.bookingId, utr: utrOf(1) }, at(2)))).toBe("invalid");
    expect(await outcome(submitUtr({ bookingId: b.bookingId, utr: "12345" }, at(2)))).toBe("invalid");
    // repeating your own UTR is fine (double tap)
    expect(await outcome(submitUtr({ bookingId: a.bookingId, utr: utrOf(1) }, at(3)))).toBe("ok");
  });

  it("reject frees the lane and tells the customer", async () => {
    const h = await holdBooking(req(), { now: T0 });
    const b = await submitUtr({ bookingId: h.bookingId, utr: utrOf(2) }, at(1));
    await ownerAction({ key: KEY, bookingId: b.id, action: "reject" }, at(10));
    expect(await lanesLeft(at(10))).toBe(4);
    expect(sent.at(-1)?.subject).toContain("not confirmed: payment not found");
  });

  it("no UTR: the hold lapses, but the owner can still verify it by its code while a lane is free", async () => {
    const h = await holdBooking(req(), { now: T0 });
    expect(await lanesLeft(at(30))).toBe(4); // hold (20 min + grace) is over
    const [row] = await ownerBookings(KEY, at(30));
    expect(row).toMatchObject({ code: upi(h).code, state: "unpaid", utr: null, holdOver: true });
    await ownerAction({ key: KEY, bookingId: h.bookingId, action: "verify" }, at(30));
    expect((await ownerBookings(KEY, at(31)))[0].state).toBe("confirmed");
    expect(await lanesLeft(at(31))).toBe(3);
  });

  it("late UTR when the slot has filled → not confirmed, flagged for the owner to sort out", async () => {
    const late = await holdBooking(req(), { now: T0 });
    for (let i = 0; i < 4; i++) {
      const h = await holdBooking(req(), { now: at(25) });
      await submitUtr({ bookingId: h.bookingId, utr: utrOf(10 + i) }, at(26));
    }
    expect(await outcome(submitUtr({ bookingId: late.bookingId, utr: utrOf(20) }, at(30)))).toBe("refunded");
    const flagged = (await ownerBookings(KEY, at(31))).find((b) => b.id === late.bookingId);
    expect(flagged).toMatchObject({ state: "late", utr: utrOf(20) });
    expect(await outcome(ownerAction({ key: KEY, bookingId: late.bookingId, action: "verify" }, at(32)))).toBe(
      "slot_full",
    );
  });

  it("the owner page needs the right key", async () => {
    expect(await outcome(ownerBookings("wrong-key"))).toBe("invalid");
    const h = await holdBooking(req(), { now: T0 });
    expect(await outcome(ownerAction({ key: "nope", bookingId: h.bookingId, action: "verify" }))).toBe("invalid");
  });
});

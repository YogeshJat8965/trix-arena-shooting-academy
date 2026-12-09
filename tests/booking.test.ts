import { createHmac } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOKING } from "@/lib/booking/config";
import { BookingError, type HoldResponse } from "@/lib/booking/types";

const L = BOOKING.lanes;
import type { Email } from "@/server/email/send";

/**
 * The booking engine against a real database. Default: in-memory PGlite. For true
 * parallel connections (the race tests mean most there), point it at Postgres:
 *   TEST_DATABASE_URL=postgres://… npm test
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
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

import {
  confirmBooking,
  getAvailability,
  holdBooking,
  razorpayWebhook,
  releaseBooking,
} from "@/server/booking/service";
import { db } from "@/server/db";
import { migrateTestDb } from "./pg";
import { bookings } from "@/server/db/schema";

const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const DATE = "2026-12-03";

let n = 0;
const req = (over: Partial<{ packageId: string; date: string; start: string; people: number }> = {}) => {
  n++;
  return {
    packageId: "couple-date",
    date: DATE,
    start: "15:00",
    customer: {
      name: `Shooter ${n}`,
      phone: "+91 98765 43210",
      email: `s${n}@example.com`,
      blueName: "Rahul",
      redName: "Priya",
    },
    consent: true as const,
    ...over,
  };
};
const mockPay = (h: HoldResponse) => ({
  bookingId: h.bookingId,
  payment: { orderId: h.payment.orderId, paymentId: `pay_mock_${h.bookingId.slice(0, 8)}`, signature: "mock" },
});
/** "ok" or the BookingError code. */
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? e.code : `crash: ${e}`),
  );
const slot = async (start: string, now = T0, date = DATE) =>
  (await getAvailability(now)).find((d) => d.date === date)!.slots.find((s) => s.start === start)!;

beforeAll(migrateTestDb);
beforeEach(async () => {
  await (await db()).delete(bookings);
  sent.length = 0;
});

describe("booking engine", () => {
  it("hold → pay → confirmed, emails sent once even if confirm repeats", async () => {
    const r = req();
    const h = await holdBooking(r, { now: T0 });
    expect(h).toMatchObject({ amount: 320_000, currency: "INR", payment: { provider: "mock" } });
    expect(new Date(h.holdExpiresAt).getTime() - T0.getTime()).toBe(10 * 60_000);

    const b = await confirmBooking(mockPay(h), at(2));
    expect(b).toMatchObject({ status: "confirmed", date: DATE, start: "15:00", end: "16:00", amount: 3200, people: 2 });
    expect(b.code).toMatch(/^TRX-[A-Z2-9]{4}$/);
    expect(b.customer.phone).toBe("9876543210");

    await confirmBooking(mockPay(h), at(3)); // the browser retried
    expect(sent).toHaveLength(2);
    const [customer, owner] = sent;
    expect(customer.to).toBe(r.customer.email);
    expect(customer.subject).toContain("Lanes booked: Couple Date"); // a lane each
    expect(customer.attachments?.[0].content).toContain("DTSTART:20261203T093000Z");
    expect(owner.to).toEqual(["owner@trix.test"]);
    expect(owner.subject).toContain("New booking");
    // one-tap WhatsApp: the customer's chat with the confirmation typed, and a share to the team group
    const toCustomer = owner.html.match(/href="(https:\/\/wa\.me\/919876543210\?text=[^"]+)"/)![1];
    const toGroup = owner.html.match(/href="(https:\/\/wa\.me\/\?text=[^"]+)"/)![1];
    const customerText = decodeURIComponent(toCustomer.split("text=")[1]);
    expect(customerText).toContain("your Trix Arena booking is confirmed ✅");
    expect(customerText).toContain(`Booking code: ${b.code}`);
    expect(customerText).toContain("Couple Date · Rahul vs Priya");
    expect(decodeURIComponent(toGroup.split("text=")[1])).toMatch(new RegExp(`^🎯 New booking · ${b.code}\n`));
    expect(owner.text).toContain("WhatsApp the customer: https://wa.me/919876543210?text=");
  });

  it("availability counts live holds; expired holds free up by themselves", async () => {
    await holdBooking(req(), { now: T0 });
    expect(await slot("15:00")).toMatchObject({ lanesLeft: L - 2, status: "open" }); // a couple: 2 lanes
    expect(await slot("15:00", at(12))).toMatchObject({ lanesLeft: L - 2 }); // inside the payment grace
    expect(await slot("15:00", at(14))).toMatchObject({ lanesLeft: L });
  });

  it("never sells more lanes than exist (12 people, one slot)", async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, () => outcome(holdBooking(req({ packageId: "solo-shooter" }), { now: T0 }))),
    );
    expect(results.filter((r) => r === "ok")).toHaveLength(L);
    expect(results.filter((r) => r === "slot_full")).toHaveLength(12 - L);
    expect(await slot("15:00")).toMatchObject({ lanesLeft: 0, status: "full" });
  });

  it("two people racing for the last lane: exactly one gets it (every slot of a day)", async () => {
    const starts = ["13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
    const solo = (start: string) => req({ start, packageId: "solo-shooter" });
    for (const start of starts) for (let i = 0; i < L - 1; i++) await holdBooking(solo(start), { now: T0 });
    const races = await Promise.all(
      starts.map((start) =>
        Promise.all([outcome(holdBooking(solo(start), { now: T0 })), outcome(holdBooking(solo(start), { now: T0 }))]),
      ),
    );
    for (const r of races) expect(r.sort()).toEqual(["ok", "slot_full"]);
  });

  it("stepping back releases the lane straight away", async () => {
    const holds = [];
    for (let i = 0; i < L; i++) holds.push(await holdBooking(req({ packageId: "solo-shooter" }), { now: T0 }));
    expect(await outcome(holdBooking(req({ packageId: "solo-shooter" }), { now: T0 }))).toBe("slot_full");
    await releaseBooking({ bookingId: holds[0].bookingId });
    expect(await outcome(holdBooking(req({ packageId: "solo-shooter" }), { now: T0 }))).toBe("ok");
  });

  it("a late payment still gets the lane if one is free", async () => {
    const h = await holdBooking(req(), { now: T0 });
    expect((await confirmBooking(mockPay(h), at(25))).status).toBe("confirmed");
  });

  it("a late payment for a lane that's gone is refunded, and both sides are told", async () => {
    const h = await holdBooking(req(), { now: T0 });
    for (let i = 0; i < L; i++) await holdBooking(req({ packageId: "solo-shooter" }), { now: at(15) }); // h's hold is dead by now
    expect(await outcome(confirmBooking(mockPay(h), at(16)))).toBe("refunded");
    expect(sent.map((m) => m.subject)).toEqual([
      expect.stringContaining("Your payment is being refunded"),
      expect.stringContaining("Refunded: late payment"),
    ]);
  });

  it("checks every request against the rules", async () => {
    const base = req();
    const cases: [unknown, string][] = [
      [req({ packageId: "nope" }), "invalid"],
      [req({ start: "15:30" }), "invalid"],
      [req({ date: "2027-12-01" }), "invalid"], // beyond a year
      [req({ date: "2026-11-30" }), "invalid"], // yesterday
      [req({ date: "2026-12-01", start: "12:00" }), "slot_full"], // inside the 30-minute cutoff
      [{ ...base, consent: false }, "invalid"],
      [{ ...base, customer: { ...base.customer, phone: "12345" } }, "invalid"],
      [{ ...base, customer: { ...base.customer, email: "not-an-email" } }, "invalid"],
      ["garbage", "invalid"],
    ];
    for (const [input, code] of cases) expect(await outcome(holdBooking(input, { now: T0 }))).toBe(code);
  });

  it("IST midnight: the date strip, today's slots and the year window roll over at 12:00 AM IST", async () => {
    const beforeMidnight = new Date("2026-12-02T18:29:00Z"); // Wed 2 Dec, 11:59 PM IST
    const afterMidnight = new Date("2026-12-02T18:31:00Z"); // Thu 3 Dec, 12:01 AM IST
    const a = await getAvailability(beforeMidnight);
    const b = await getAvailability(afterMidnight);
    expect([a[0].date, a.at(-1)!.date, a.length]).toEqual(["2026-12-02", "2026-12-15", 14]);
    expect([b[0].date, b.at(-1)!.date, b.length]).toEqual(["2026-12-03", "2026-12-16", 14]);
    expect(a[0].slots.every((s) => s.status === "past")).toBe(true); // 11:59 PM: nothing left today
    expect(b[0].slots.every((s) => s.status !== "past")).toBe(true); // a new day, all open

    const at3Dec = (start: string, now: Date) => holdBooking({ ...req(), date: "2026-12-03", start }, { now });
    expect(await outcome(at3Dec("12:00", afterMidnight))).toBe("ok");
    expect(await outcome(holdBooking({ ...req(), date: "2026-12-02", start: "20:00" }, { now: afterMidnight }))).toBe(
      "invalid", // yesterday
    );
    // a year ahead: the last bookable day rolls over at midnight too
    expect(await outcome(holdBooking({ ...req(), date: "2027-12-02" }, { now: beforeMidnight }))).toBe("invalid"); // day 366
    expect(await outcome(holdBooking({ ...req(), date: "2027-12-02" }, { now: afterMidnight }))).toBe("ok"); // now day 365
  });

  it("a year ahead: book any day up to 365 days out; months load on their own", async () => {
    expect(await outcome(holdBooking({ ...req(), date: "2027-03-15" }, { now: T0 }))).toBe("ok");
    expect(await outcome(holdBooking({ ...req(), date: "2027-11-30" }, { now: T0 }))).toBe("ok"); // day 365
    expect(await outcome(holdBooking({ ...req(), date: "2027-12-01" }, { now: T0 }))).toBe("invalid"); // day 366

    // the calendar view asks a month at a time
    const march = await getAvailability(T0, undefined, { from: "2027-03-01", days: 31 });
    expect([march.length, march[0].date, march.at(-1)!.date]).toEqual([31, "2027-03-01", "2027-03-31"]);
    expect(march.find((d) => d.date === "2027-03-15")!.slots.find((s) => s.start === "15:00")!.lanesLeft).toBe(L - 2);
    // the last month is cut at the last bookable day
    const nov = await getAvailability(T0, undefined, { from: "2027-11-01", days: 30 });
    expect(nov.at(-1)!.date).toBe("2027-11-30");
    // only real ranges
    const bad = (range: { from: string; days: number }) => outcome(getAvailability(T0, undefined, range));
    expect(await bad({ from: "2026-11-30", days: 5 })).toBe("invalid"); // yesterday
    expect(await bad({ from: "2027-12-01", days: 5 })).toBe("invalid"); // past the year
    expect(await bad({ from: "2027-01-01", days: 90 })).toBe("invalid"); // too many days at once
    expect(await bad({ from: "1/1/2027", days: 5 })).toBe("invalid");
  });

  it("same-day cutoff: bookable until exactly 30 minutes before the slot", async () => {
    const ist = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00+05:30`);
    const today = (now: Date) => holdBooking({ ...req(), date: "2026-12-03", start: "15:00" }, { now });
    expect(await outcome(today(ist("14:30")))).toBe("ok");
    expect(await outcome(today(ist("14:31")))).toBe("slot_full");
    expect(await outcome(today(ist("15:10")))).toBe("slot_full");
  });

  it("limits how many lanes one visitor can hold at once", async () => {
    for (const start of ["13:00", "14:00", "15:00"]) await holdBooking(req({ start }), { now: T0, ip: "1.2.3.4" });
    expect(await outcome(holdBooking(req({ start: "16:00" }), { now: T0, ip: "1.2.3.4" }))).toBe("too_many");
    expect(await outcome(holdBooking(req({ start: "16:00" }), { now: T0, ip: "5.6.7.8" }))).toBe("ok");
  });

  it("two groups racing for the same 2 hours: exactly one gets them (never more than the lanes)", async () => {
    const group = (people: number, start = "15:00") => req({ packageId: "group", people, start });
    // 10 people = 5 lanes at 3 PM and 4 PM; two such groups can't both fit in 7 lanes
    const two = await Promise.all([
      outcome(holdBooking(group(10), { now: T0 })),
      outcome(holdBooking(group(10), { now: T0 })),
    ]);
    expect(two.sort()).toEqual(["ok", "slot_full"]);
    expect([(await slot("15:00")).lanesLeft, (await slot("16:00")).lanesLeft]).toEqual([L - 5, L - 5]);

    // the last 2 lanes at 4 PM: a group of 4 (2 lanes × 2 h from 4 PM) and 3 solos race; never overbooked
    const racers = await Promise.all([
      outcome(holdBooking(group(4, "16:00"), { now: T0 })),
      ...Array.from({ length: 3 }, () =>
        outcome(holdBooking(req({ packageId: "solo-shooter", start: "16:00" }), { now: T0 })),
      ),
    ]);
    expect(racers.filter((r) => r === "ok").length).toBeGreaterThanOrEqual(1);
    expect((await slot("16:00")).lanesLeft).toBeGreaterThanOrEqual(0);
    const rows = await (await db()).select().from(bookings);
    const at4 = rows.filter((r) => r.status === "held" && r.start <= "16:00" && r.end > "16:00");
    expect(at4.reduce((n, r) => n + r.lanes, 0)).toBeLessThanOrEqual(L);
  });

  it("refuses a confirmation for someone else's order", async () => {
    const a = await holdBooking(req(), { now: T0 });
    const b = await holdBooking(req(), { now: T0 });
    const forged = { bookingId: a.bookingId, payment: { ...mockPay(b).payment } };
    expect(await outcome(confirmBooking(forged, at(1)))).toBe("payment_failed");
  });
});

// ---------------------------------------------------------------------------- Razorpay

describe("with Razorpay (fake gateway)", () => {
  const KEY = "rzp_test_abc";
  const SECRET = "secret_123";
  const WHSEC = "whsec_456";
  const calls: { path: string; body: Record<string, unknown> | null; auth?: string }[] = [];
  let server: http.Server;

  const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
  const webhook = (orderId: string, paymentId: string, amount: number, event = "payment.captured") => {
    const body = JSON.stringify({
      event,
      payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, status: "captured" } } },
    });
    return [body, hmac(WHSEC, body)] as const;
  };

  beforeAll(async () => {
    server = http.createServer((rq, rs) => {
      let data = "";
      rq.on("data", (c) => (data += c));
      rq.on("end", () => {
        const body = data ? JSON.parse(data) : null;
        calls.push({ path: rq.url!, body, auth: rq.headers.authorization });
        rs.setHeader("content-type", "application/json");
        if (rq.url === "/v1/orders")
          return rs.end(JSON.stringify({ id: `order_fake${calls.length}`, amount: body.amount, status: "created" }));
        const refund = rq.url!.match(/^\/v1\/payments\/(.+)\/refund$/);
        if (refund) return rs.end(JSON.stringify({ id: `rfnd_${refund[1]}`, status: "processed" }));
        rs.statusCode = 404;
        rs.end("{}");
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    Object.assign(process.env, {
      RAZORPAY_KEY_ID: KEY,
      RAZORPAY_KEY_SECRET: SECRET,
      RAZORPAY_WEBHOOK_SECRET: WHSEC,
      RAZORPAY_API_BASE: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    });
  });
  afterAll(() => {
    server.close();
    for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "RAZORPAY_API_BASE"])
      delete process.env[k];
  });
  beforeEach(() => {
    calls.length = 0;
  });

  it("a group: the order is for ₹500 per person (or the full ₹1,500 each), and says who it's for", async () => {
    const h = await holdBooking({ ...req({ packageId: "group", people: 10 }), advance: 5_000 }, { now: T0 });
    expect(h).toMatchObject({ amount: 500_000, total: 1_500_000, advance: 5_000 });
    const order = calls.find((c) => c.path === "/v1/orders")!.body!;
    expect(order).toMatchObject({ amount: 500_000, currency: "INR" });
    expect(order.notes).toMatchObject({
      package: "Group × 10 people",
      slot: `${DATE} 15:00–17:00`,
      payment: "advance of 15000",
    });
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_grp", 500_000), at(1))).toMatchObject({
      status: "confirmed",
    });
    expect([(await slot("15:00", at(2))).lanesLeft, (await slot("16:00", at(2))).lanesLeft]).toEqual([L - 5, L - 5]);
    // a wrong amount (the full price instead of the advance) is ignored
    const full = await holdBooking(req({ packageId: "group", people: 3, start: "18:00" }), { now: T0 });
    expect(full).toMatchObject({ amount: 450_000, total: 450_000 });
    expect(await razorpayWebhook(...webhook(full.payment.orderId, "pay_x", 150_000), at(1))).toEqual({
      ignored: "amount mismatch",
    });
  });

  it("order → signed checkout result → confirmed; the webhook afterwards changes nothing", async () => {
    const h = await holdBooking(req(), { now: T0 });
    expect(h.payment).toMatchObject({ provider: "razorpay", keyId: KEY, orderId: "order_fake1" });
    expect(calls[0].body).toMatchObject({ amount: 320_000, currency: "INR", receipt: expect.stringMatching(/^TRX-/) });
    expect(calls[0].auth).toBe(`Basic ${Buffer.from(`${KEY}:${SECRET}`).toString("base64")}`);

    const payment = {
      orderId: h.payment.orderId,
      paymentId: "pay_1",
      signature: hmac(SECRET, `${h.payment.orderId}|pay_1`),
    };
    expect(
      await outcome(
        confirmBooking({ bookingId: h.bookingId, payment: { ...payment, signature: "f".repeat(64) } }, at(1)),
      ),
    ).toBe("payment_failed");
    expect((await confirmBooking({ bookingId: h.bookingId, payment }, at(1))).status).toBe("confirmed");
    expect(sent.map((m) => m.subject)).toEqual([
      expect.stringMatching(/^\[TEST\] Lanes booked/),
      expect.stringMatching(/^\[TEST\] New booking/),
    ]);

    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_1", 320_000), at(2))).toMatchObject({
      status: "confirmed",
    });
    expect(sent).toHaveLength(2);
  });

  it("an advance opens an order for the advance only; a late one refunds just that", async () => {
    const h = await holdBooking({ ...req(), advance: 1000 }, { now: T0 });
    expect(calls[0].body).toMatchObject({ amount: 100_000 });
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_adv", 320_000), at(1))).toEqual({
      ignored: "amount mismatch",
    });
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_adv", 100_000), at(1))).toMatchObject({
      status: "confirmed",
    });
    expect(sent[0].text).toContain("To pay at the counter: ₹2,200");

    const late = await holdBooking({ ...req(), advance: 500 }, { now: T0 });
    for (let i = 0; i < L - 2; i++) await holdBooking(req({ packageId: "solo-shooter" }), { now: at(15) }); // h has 2 lanes; the rest fill up
    expect(await razorpayWebhook(...webhook(late.payment.orderId, "pay_late_adv", 50_000), at(16))).toMatchObject({
      status: "conflict",
    });
    expect(calls.find((c) => c.path === "/v1/payments/pay_late_adv/refund")?.body).toMatchObject({ amount: 50_000 });
  });

  it("browser confirm and webhook at the same moment: one booking, one set of emails", async () => {
    const h = await holdBooking(req(), { now: T0 });
    const payment = {
      orderId: h.payment.orderId,
      paymentId: "pay_same",
      signature: hmac(SECRET, `${h.payment.orderId}|pay_same`),
    };
    const results = await Promise.all([
      confirmBooking({ bookingId: h.bookingId, payment }, at(1)),
      razorpayWebhook(...webhook(h.payment.orderId, "pay_same", 320_000), at(1)),
      razorpayWebhook(...webhook(h.payment.orderId, "pay_same", 320_000, "order.paid"), at(1)),
      confirmBooking({ bookingId: h.bookingId, payment }, at(1)),
    ]);
    expect(results.every((r) => (r as { status?: string }).status === "confirmed")).toBe(true);
    await new Promise((r) => setTimeout(r, 200)); // let effects settle
    expect(sent.filter((m) => m.subject.includes("Lanes booked"))).toHaveLength(1);
    expect(sent.filter((m) => m.subject.includes("New booking"))).toHaveLength(1);
    expect(await slot("15:00", at(2))).toMatchObject({ lanesLeft: L - 2 });
  });

  it("the webhook alone confirms a booking when the visitor closed the tab", async () => {
    const h = await holdBooking(req(), { now: T0 });
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_2", 320_000, "order.paid"), at(3))).toMatchObject({
      status: "confirmed",
    });
    expect(sent).toHaveLength(2);
  });

  it("ignores forged webhooks and wrong amounts", async () => {
    const h = await holdBooking(req(), { now: T0 });
    const [body] = webhook(h.payment.orderId, "pay_3", 320_000);
    expect(await outcome(razorpayWebhook(body, hmac("wrong", body), at(1)))).toBe("invalid");
    expect(await outcome(razorpayWebhook(body, null, at(1)))).toBe("invalid");
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_3", 100), at(1))).toEqual({
      ignored: "amount mismatch",
    });
    expect(await slot("15:00")).toMatchObject({ lanesLeft: L - 2 }); // still just a hold
  });

  it("a late payment for a lane that's gone is refunded through the gateway", async () => {
    const h = await holdBooking(req(), { now: T0 });
    for (let i = 0; i < L; i++) await holdBooking(req({ packageId: "solo-shooter" }), { now: at(15) });
    expect(await razorpayWebhook(...webhook(h.payment.orderId, "pay_late", 320_000), at(16))).toMatchObject({
      status: "conflict",
    });
    expect(calls.find((c) => c.path === "/v1/payments/pay_late/refund")?.body).toMatchObject({ amount: 320_000 });
    expect(sent.map((m) => m.subject)).toEqual([
      expect.stringContaining("Your payment is being refunded"),
      expect.stringContaining("Refunded: late payment"),
    ]);
  });
});

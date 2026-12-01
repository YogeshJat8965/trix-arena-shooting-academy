import "server-only";
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, gt, gte, inArray, lte, ne, or, sql } from "drizzle-orm";
import { PACKAGES, activePackages } from "@/content/packages";
import { EMPTY_CALENDAR, dayAvailability, isDayClosed, lanesTaken, type CalendarState } from "@/lib/booking/capacity";
import { parseCalendar, type BookingEventPosition } from "@/lib/booking/calendar-rules";
import { BOOKING, BOOKINGS_ENABLED } from "@/lib/booking/config";
import {
  confirmRequestSchema,
  holdRequestSchema,
  ownerActionSchema,
  releaseRequestSchema,
  utrRequestSchema,
} from "@/lib/booking/schema";
import { bookingDays, isBookable, slotEnd, slotStarts } from "@/lib/booking/slots";
import { BookingError, type Booking, type DayAvailability, type HoldResponse } from "@/lib/booking/types";
import { getEvent, listEvents } from "../calendar";
import { db, type DB } from "../db";
import { bookings, type BookingRow } from "../db/schema";
import { env } from "../env";
import { createOrder, verifyPaymentSignature, verifyWebhookSignature, type WebhookEvent } from "../razorpay";
import { runEffects, runPendingEffects } from "./effects";

/**
 * The booking engine. Rules:
 *  - A lane is taken by a confirmed booking, a live hold, or a calendar entry.
 *  - Holds last BOOKING.holdMinutes; they expire lazily (an old "held" row stops counting).
 *  - Every "is there room → take it" runs under a per-day Postgres advisory lock, so two
 *    people racing for the last lane can't both get it.
 *  - Confirming is idempotent: the browser callback and the Razorpay webhook may both
 *    arrive; the first one wins and runs the side effects (emails, calendar) once.
 *  - Direct UPI has no gateway to ask, so the visitor's UTR makes the booking "pending"
 *    (the lane is theirs) and the owner confirms it after seeing the money arrive.
 */

/** A payment landing just after the visitor's timer (slow UPI) still gets its lane. */
export const GRACE_MS = 3 * 60_000;
const MAX_HOLDS_PER_VISITOR = 3;

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

/** Rows occupying a lane at `now`. */
const active = (now: Date) =>
  or(
    inArray(bookings.status, ["confirmed", "pending"]),
    and(eq(bookings.status, "held"), gt(bookings.holdExpiresAt, new Date(now.getTime() - GRACE_MS))),
  );

/** Serialises every booking change for one day (transaction-scoped, released on commit). */
const lockDay = (tx: Tx, date: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`trix:${date}`}))`);

const invalid = (message: string) => new BookingError("invalid", message);

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => `TRX-${Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("")}`;

function toPublic(r: BookingRow): Booking {
  return {
    id: r.id,
    code: r.code,
    status: r.status === "pending" ? "pending" : "confirmed",
    packageId: r.packageId,
    date: r.date,
    start: r.start,
    end: r.end,
    people: r.people as 1 | 2,
    customer: {
      name: r.name,
      phone: r.phone,
      email: r.email,
      blueName: r.blueName ?? undefined,
      redName: r.redName ?? undefined,
    },
    amount: r.amount / 100,
  };
}

// ------------------------------------------------------------------ calendar

const calendarCache = new Map<string, { at: number; state: CalendarState }>();
/** Tests change the calendar between calls. */
export const clearCalendarCache = () => calendarCache.clear();

/**
 * The owner's calendar for a date range, parsed. Also applies the owner's drags and
 * deletions of booking events to the database. Cached briefly for the date strip;
 * read fresh (maxAgeMs 0) right before taking a lane. If Google is unreachable the
 * last known state (or none) is used, so a calendar outage never stops bookings.
 */
async function calendarFor(from: string, to: string, maxAgeMs: number): Promise<CalendarState> {
  const g = env().google;
  if (!g) return EMPTY_CALENDAR;
  const key = `${from}|${to}`;
  const hit = calendarCache.get(key);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.state;
  try {
    const { state, bookings: positions } = parseCalendar(await listEvents(g, from, to));
    calendarCache.set(key, { at: Date.now(), state });
    await reconcile(from, to, positions).catch((err) => console.error("[calendar] reconcile failed", err));
    return state;
  } catch (err) {
    console.error("[calendar] read failed", err);
    return hit?.state ?? EMPTY_CALENDAR;
  }
}

/** Owner moved a booking event → move the booking. Deleted it → cancel the booking. */
async function reconcile(from: string, to: string, positions: BookingEventPosition[]) {
  const g = env().google;
  if (!g) return;
  const d = await db();
  const rows = await d
    .select()
    .from(bookings)
    .where(and(eq(bookings.status, "confirmed"), gte(bookings.date, from), lte(bookings.date, to)));

  // bookings in this window whose event wasn't listed here: dragged far away, look them up
  const seen = new Set(positions.map((p) => p.bookingId));
  const missing = rows.filter((r) => r.calendarEventId && !seen.has(r.id)).slice(0, 5);
  for (const r of missing) {
    const ev = await getEvent(g, r.calendarEventId!);
    if (!ev) positions.push({ bookingId: r.id, eventId: r.calendarEventId!, cancelled: true });
    else positions.push(...parseCalendar([ev]).bookings);
  }

  const ids = positions.map((p) => p.bookingId);
  const known = ids.length ? await d.select().from(bookings).where(inArray(bookings.id, ids)) : [];
  for (const p of positions) {
    const r = known.find((x) => x.id === p.bookingId);
    if (!r || r.status !== "confirmed") continue;
    if (p.cancelled) {
      await d.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, r.id));
      console.log(`[calendar] ${r.code} cancelled from the calendar`);
    } else if (p.date && p.start && p.end && (p.date !== r.date || p.start !== r.start || p.end !== r.end)) {
      await d.update(bookings).set({ date: p.date, start: p.start, end: p.end }).where(eq(bookings.id, r.id));
      console.log(`[calendar] ${r.code} moved to ${p.date} ${p.start}`);
    }
  }
}

// ------------------------------------------------------------------ availability

/** The date strip: today + the next 13 days (IST, by the server's clock). */
export async function getAvailability(now = new Date()): Promise<DayAvailability[]> {
  const days = bookingDays(now);
  const from = days[0];
  const to = days[days.length - 1];
  const calendar = await calendarFor(from, to, 30_000);
  const d = await db();
  const rows = await d
    .select({ date: bookings.date, start: bookings.start, end: bookings.end })
    .from(bookings)
    .where(and(gte(bookings.date, from), lte(bookings.date, to), active(now)));
  // finish any emails / calendar events a crashed request left undone
  await runPendingEffects(now).catch((err) => console.error("[effects] sweep failed", err));
  return days.map((date) =>
    dayAvailability(
      date,
      now,
      rows.filter((r) => r.date === date),
      calendar,
    ),
  );
}

// ------------------------------------------------------------------ hold

/** Take a lane for 10 minutes and open a payment order for it. */
export async function holdBooking(input: unknown, ctx: { ip?: string | null; now?: Date } = {}): Promise<HoldResponse> {
  const now = ctx.now ?? new Date();
  const cfg = env();
  if (!BOOKINGS_ENABLED) throw new BookingError("closed", "Online booking is paused. Call or WhatsApp us to book.");
  if (!cfg.razorpay && !cfg.upi && !cfg.mockPayments)
    throw new BookingError("closed", "Online payment isn't switched on yet. Call or WhatsApp us to book.");

  const parsed = holdRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues[0]?.message ?? "Check your details and try again.");
  const req = parsed.data;

  const pkg = activePackages(now).find((p) => p.id === req.packageId);
  if (!pkg) throw invalid("That experience isn't available right now.");
  if (!bookingDays(now).includes(req.date) || !slotStarts().includes(req.start))
    throw invalid("Pick a day and time from the list.");
  if (!isBookable(req.date, req.start, now))
    throw new BookingError("slot_full", "That time has just closed for booking. Pick another.");

  const calendar = await calendarFor(req.date, req.date, 0);
  if (isDayClosed(req.date, calendar))
    throw new BookingError("slot_full", "The range is closed that day. Pick another day.");

  const d = await db();
  const ipHash = ctx.ip ? createHash("sha256").update(`${cfg.secret}|${ctx.ip}`).digest("hex").slice(0, 32) : null;
  if (ipHash) {
    const [{ n }] = await d
      .select({ n: sql<number>`count(*)::int` })
      .from(bookings)
      .where(and(eq(bookings.ipHash, ipHash), eq(bookings.status, "held"), gt(bookings.holdExpiresAt, now)));
    if (n >= MAX_HOLDS_PER_VISITOR)
      throw new BookingError("too_many", "You already have lanes on hold. Finish paying for one, or wait 10 minutes.");
  }

  const provider = cfg.razorpay ? "razorpay" : cfg.upi ? "upi" : "mock";
  const holdMs = (provider === "upi" ? BOOKING.upiHoldMinutes : BOOKING.holdMinutes) * 60_000;
  const row = await d.transaction(async (tx) => {
    await lockDay(tx, req.date);
    const taken = await tx
      .select({ start: bookings.start, end: bookings.end })
      .from(bookings)
      .where(and(eq(bookings.date, req.date), active(now)));
    if (lanesTaken(req.start, taken, calendar.blocks[req.date]) >= BOOKING.lanes)
      throw new BookingError("slot_full", "That lane just filled up. Pick another time.");

    for (let attempt = 0; attempt < 6; attempt++) {
      const [inserted] = await tx
        .insert(bookings)
        .values({
          id: randomUUID(),
          code: newCode(),
          status: "held",
          packageId: pkg.id,
          people: pkg.people,
          amount: pkg.price * 100,
          date: req.date,
          start: req.start,
          end: slotEnd(req.start),
          name: req.customer.name,
          phone: req.customer.phone,
          email: req.customer.email.toLowerCase(),
          blueName: req.customer.blueName || null,
          redName: req.customer.redName || null,
          holdExpiresAt: new Date(now.getTime() + holdMs),
          provider,
          ipHash,
          createdAt: now,
        })
        .onConflictDoNothing({ target: bookings.code })
        .returning();
      if (inserted) return inserted;
    }
    throw new Error("Couldn't allocate a booking code");
  });

  let payment: HoldResponse["payment"];
  if (cfg.razorpay) {
    try {
      const order = await createOrder(cfg.razorpay, {
        amount: row.amount,
        receipt: row.code,
        notes: { bookingId: row.id, code: row.code, slot: `${row.date} ${row.start}`, package: pkg.name },
      });
      payment = { provider: "razorpay", orderId: order.id, keyId: cfg.razorpay.keyId };
    } catch (err) {
      console.error("[razorpay] order failed", err);
      await d.update(bookings).set({ status: "released" }).where(eq(bookings.id, row.id));
      throw new BookingError("payment_failed", "Couldn't start the payment. Try again in a moment.");
    }
  } else if (cfg.upi) {
    payment = {
      provider: "upi",
      orderId: `upi_${row.code}`,
      code: row.code,
      uri: upiUri(cfg.upi, row.amount, row.code),
      payeeName: cfg.upi.name,
    };
  } else {
    payment = { provider: "mock", orderId: `order_mock_${row.id.replace(/-/g, "").slice(0, 14)}` };
  }
  await d.update(bookings).set({ orderId: payment.orderId }).where(eq(bookings.id, row.id));

  return {
    bookingId: row.id,
    holdExpiresAt: row.holdExpiresAt.toISOString(),
    amount: row.amount,
    currency: "INR",
    payment,
  };
}

/**
 * A UPI "pay" link (NPCI deep-link format) with the amount and the booking code as the
 * note. The QR on screen and the "Pay with UPI app" button are both this string.
 */
export function upiUri(upi: { id: string; name: string; mc?: string }, amountPaise: number, code: string) {
  const q = [
    ["pa", upi.id],
    ["pn", upi.name],
    // merchant category code from a bank/merchant QR; some apps limit merchant VPAs without it
    ...(upi.mc ? [["mc", upi.mc]] : []),
    ["am", (amountPaise / 100).toFixed(2)],
    ["cu", "INR"],
    ["tn", code],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, "@")}`) // some UPI apps want a literal @
    .join("&");
  return `upi://pay?${q}`;
}

// ------------------------------------------------------------------ confirm

/**
 * Paid → confirmed, exactly once. A payment inside the hold (plus grace) always gets
 * its lane. A late one gets it only if a lane is still free; otherwise the booking
 * becomes a "conflict" and effects.ts refunds it and tells both sides.
 */
async function finalize(id: string, paymentId: string, now: Date): Promise<BookingRow> {
  const d = await db();
  const [before] = await d.select().from(bookings).where(eq(bookings.id, id));
  if (!before) throw invalid("We couldn't find that booking.");
  if (before.status !== "held" && before.status !== "released") return before;

  const inTime = (r: BookingRow) => r.status === "held" && r.holdExpiresAt.getTime() + GRACE_MS > now.getTime();
  const calendar = inTime(before) ? EMPTY_CALENDAR : await calendarFor(before.date, before.date, 0);

  const { row, changed } = await d.transaction(async (tx) => {
    await lockDay(tx, before.date);
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, id)).for("update");
    if (cur.status !== "held" && cur.status !== "released") return { row: cur, changed: false };

    let ok = inTime(cur);
    if (!ok) {
      const others = await tx
        .select({ start: bookings.start, end: bookings.end })
        .from(bookings)
        .where(and(eq(bookings.date, cur.date), ne(bookings.id, cur.id), active(now)));
      ok = !isDayClosed(cur.date, calendar) && lanesTaken(cur.start, others, calendar.blocks[cur.date]) < BOOKING.lanes;
    }
    const [updated] = await tx
      .update(bookings)
      .set(ok ? { status: "confirmed", paymentId, confirmedAt: now } : { status: "conflict", paymentId })
      .where(eq(bookings.id, id))
      .returning();
    return { row: updated, changed: true };
  });

  if (changed) await runEffects(row.id).catch((err) => console.error("[effects]", row.code, err));
  return row;
}

function publicOrThrow(row: BookingRow): Booking {
  if (row.status === "confirmed") return toPublic(row);
  if (row.status === "conflict")
    throw new BookingError(
      "refunded",
      "Your payment came through after the hold ended and that lane had gone. A full refund has started; the email has the details.",
    );
  throw invalid("This booking was cancelled. Call or WhatsApp us if that's unexpected.");
}

/** The browser's success callback: verify the gateway's signature, then confirm. */
export async function confirmBooking(input: unknown, now = new Date()): Promise<Booking> {
  const parsed = confirmRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid("Bad confirmation request.");
  const { bookingId, payment } = parsed.data;
  const cfg = env();

  const d = await db();
  const [row] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!row) throw invalid("We couldn't find that booking.");
  if (row.orderId !== payment.orderId)
    throw new BookingError("payment_failed", "That payment doesn't match this booking.");

  if (row.provider === "razorpay") {
    if (
      !cfg.razorpay ||
      !verifyPaymentSignature(payment.orderId, payment.paymentId, payment.signature, cfg.razorpay.keySecret)
    )
      throw new BookingError(
        "payment_failed",
        "We couldn't verify that payment. If money left your account, WhatsApp us your payment ID.",
      );
  } else if (!cfg.mockPayments) {
    throw new BookingError("payment_failed", "Test payments are switched off.");
  }

  return publicOrThrow(await finalize(row.id, payment.paymentId, now));
}

/** Razorpay → us, server to server. Confirms even if the visitor closed the tab. */
export async function razorpayWebhook(rawBody: string, signature: string | null, now = new Date()) {
  const secret = env().razorpay?.webhookSecret;
  if (!secret) throw new BookingError("closed", "Webhook not configured.");
  if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) throw invalid("Bad signature.");

  const evt = JSON.parse(rawBody) as WebhookEvent;
  if (evt.event !== "payment.captured" && evt.event !== "order.paid") return { ignored: evt.event };
  const p = evt.payload?.payment?.entity;
  if (!p?.order_id) return { ignored: "no order" };

  const d = await db();
  const [row] = await d.select().from(bookings).where(eq(bookings.orderId, p.order_id));
  if (!row) return { ignored: "unknown order" };
  if (p.amount !== row.amount) {
    console.error(`[razorpay] amount mismatch on ${row.code}: paid ${p.amount}, expected ${row.amount}`);
    return { ignored: "amount mismatch" };
  }
  const done = await finalize(row.id, p.id, now);
  return { code: done.code, status: done.status };
}

// ------------------------------------------------------------------ direct UPI

/** Is there a lane for this row at its slot, not counting the row itself? */
async function laneFreeFor(tx: Tx, row: BookingRow, now: Date, calendar: CalendarState) {
  const others = await tx
    .select({ start: bookings.start, end: bookings.end })
    .from(bookings)
    .where(and(eq(bookings.date, row.date), ne(bookings.id, row.id), active(now)));
  return !isDayClosed(row.date, calendar) && lanesTaken(row.start, others, calendar.blocks[row.date]) < BOOKING.lanes;
}

const isUniqueViolation = (err: unknown) =>
  (err as { code?: string; cause?: { code?: string } })?.code === "23505" ||
  (err as { cause?: { code?: string } })?.cause?.code === "23505";

/**
 * The visitor paid by UPI and entered the UTR. Inside the hold the lane becomes theirs
 * ("pending" until the owner sees the money). After the hold it's theirs only if a lane
 * is still free; if not, the booking is marked for a refund and both sides are told.
 */
export async function submitUtr(input: unknown, now = new Date()): Promise<Booking> {
  const parsed = utrRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues[0]?.message ?? "Check the UPI reference and try again.");
  const { bookingId, utr } = parsed.data;

  const d = await db();
  const [before] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!before || before.provider !== "upi") throw invalid("We couldn't find that booking.");
  if (before.status === "pending" || before.status === "confirmed") {
    if (before.utr === utr) return toPublic(before);
    throw invalid("This booking already has a payment reference. WhatsApp us if something's wrong.");
  }
  if (before.status !== "held" && before.status !== "released")
    throw invalid("This booking was cancelled. Don't pay again: WhatsApp us your UPI reference.");

  const [dupe] = await d
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.utr, utr), ne(bookings.id, bookingId)));
  if (dupe) throw invalid("That UPI reference is already used for another booking. Check the number, or WhatsApp us.");

  const inTime = before.status === "held" && before.holdExpiresAt.getTime() + GRACE_MS > now.getTime();
  const calendar = inTime ? EMPTY_CALENDAR : await calendarFor(before.date, before.date, 0);

  let row: BookingRow;
  try {
    row = await d.transaction(async (tx) => {
      await lockDay(tx, before.date);
      const [cur] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update");
      if (cur.status !== "held" && cur.status !== "released") return cur;
      const ok = inTime || (await laneFreeFor(tx, cur, now, calendar));
      const [updated] = await tx
        .update(bookings)
        .set({ status: ok ? "pending" : "conflict", utr, utrAt: now, paymentId: `UPI ${utr}` })
        .where(eq(bookings.id, bookingId))
        .returning();
      return updated;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw invalid("That UPI reference is already used for another booking.");
    throw err;
  }

  await runEffects(row.id).catch((err) => console.error("[effects]", row.code, err));
  if (row.status === "conflict")
    throw new BookingError(
      "refunded",
      "Your hold ran out and that lane went to someone else. Don't pay again: the range will call you to move you to another time or refund you.",
    );
  if (row.status !== "pending" && row.status !== "confirmed") throw invalid("This booking was cancelled.");
  return toPublic(row);
}

// ------------------------------------------------------------------ owner (UPI checks)

function assertOwner(key: string) {
  const want = env().ownerKey;
  const a = Buffer.from(key);
  const b = Buffer.from(want);
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) throw new BookingError("invalid", "Not found.");
}

export type OwnerBooking = {
  id: string;
  code: string;
  /** pending: UTR entered, check and verify · unpaid: no UTR (hold may have run out) · rest: done */
  state: "pending" | "unpaid" | "late" | "confirmed" | "rejected";
  packageName: string;
  amount: number;
  date: string;
  start: string;
  name: string;
  phone: string;
  email: string;
  utr: string | null;
  createdAt: string;
  holdOver: boolean;
};

/** The owner's list: what needs checking, recent unpaid holds (findable by code), recent decisions. */
export async function ownerBookings(key: string, now = new Date()) {
  assertOwner(key);
  const d = await db();
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const rows = await d
    .select()
    .from(bookings)
    .where(and(eq(bookings.provider, "upi"), gt(bookings.createdAt, since)))
    .orderBy(sql`${bookings.createdAt} desc`)
    .limit(200);
  const recentUnpaid = new Date(now.getTime() - 2 * 86_400_000);
  const list: OwnerBooking[] = [];
  for (const r of rows) {
    const state: OwnerBooking["state"] | null =
      r.status === "pending"
        ? "pending"
        : r.status === "conflict"
          ? "late"
          : r.status === "confirmed"
            ? "confirmed"
            : r.status === "rejected"
              ? "rejected"
              : (r.status === "held" || r.status === "released") && r.createdAt > recentUnpaid
                ? "unpaid"
                : null;
    if (!state) continue;
    const pkg = PACKAGES.find((p) => p.id === r.packageId);
    list.push({
      id: r.id,
      code: r.code,
      state,
      packageName: pkg?.name ?? r.packageId,
      amount: r.amount / 100,
      date: r.date,
      start: r.start,
      name: r.name,
      phone: r.phone,
      email: r.email,
      utr: r.utr,
      createdAt: r.createdAt.toISOString(),
      holdOver: r.status !== "held" || r.holdExpiresAt.getTime() + GRACE_MS < now.getTime(),
    });
  }
  return list;
}

/**
 * Owner checked their UPI app. Verify → confirmed (calendar + customer email). A hold
 * that never got a UTR (found by the code in the payment note) or a late payment can
 * be verified too, if a lane is free. Reject → the lane is freed and the customer told.
 */
export async function ownerAction(input: unknown, now = new Date()) {
  const parsed = ownerActionSchema.safeParse(input);
  if (!parsed.success) throw invalid("Bad request.");
  const { key, bookingId, action } = parsed.data;
  assertOwner(key);

  const d = await db();
  const [before] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!before || before.provider !== "upi") throw invalid("We couldn't find that booking.");
  const open = ["pending", "held", "released", "conflict"];
  if (!open.includes(before.status)) return { code: before.code, status: before.status };

  const calendar = action === "verify" ? await calendarFor(before.date, before.date, 0) : EMPTY_CALENDAR;
  const row = await d.transaction(async (tx) => {
    await lockDay(tx, before.date);
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update");
    if (!open.includes(cur.status)) return cur;
    if (action === "reject") {
      const [r] = await tx.update(bookings).set({ status: "rejected" }).where(eq(bookings.id, cur.id)).returning();
      return r;
    }
    const holdsLane =
      cur.status === "pending" || (cur.status === "held" && cur.holdExpiresAt.getTime() + GRACE_MS > now.getTime());
    if (!holdsLane && !(await laneFreeFor(tx, cur, now, calendar)))
      throw new BookingError(
        "slot_full",
        "No lane is free at that time any more. Call the customer to pick another time, or refund them.",
      );
    const [r] = await tx
      .update(bookings)
      .set({
        status: "confirmed",
        confirmedAt: now,
        paymentId: cur.paymentId ?? "UPI (verified by owner)",
        ownerEmailedAt: cur.ownerEmailedAt ?? now, // the owner did this themselves
      })
      .where(eq(bookings.id, cur.id))
      .returning();
    return r;
  });

  await runEffects(row.id).catch((err) => console.error("[effects]", row.code, err));
  return { code: row.code, status: row.status };
}

// ------------------------------------------------------------------ release

/** The visitor stepped back from paying: free the lane now instead of in 10 minutes. */
export async function releaseBooking(input: unknown) {
  const parsed = releaseRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid("Bad request.");
  const d = await db();
  await d
    .update(bookings)
    .set({ status: "released" })
    .where(and(eq(bookings.id, parsed.data.bookingId), eq(bookings.status, "held")));
  return { ok: true };
}

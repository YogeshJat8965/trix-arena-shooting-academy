import "server-only";
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, gt, gte, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import { PACKAGES, activePackages } from "@/content/packages";
import {
  EMPTY_CALENDAR,
  dayAvailability,
  isDayClosed,
  lanesTaken,
  shortfall,
  type CalendarState,
} from "@/lib/booking/capacity";
import { parseCalendar, type BookingEventPosition } from "@/lib/booking/calendar-rules";
import { isGroup, planFor, priceFor, spanOf, type Plan } from "@/lib/booking/plan";
import { BOOKING, BOOKINGS_ENABLED, advanceChoices } from "@/lib/booking/config";
import {
  CUSTOM_PACKAGE,
  cancelRequestSchema,
  collectRequestSchema,
  confirmRequestSchema,
  deskBookingSchema,
  holdRequestSchema,
  releaseRequestSchema,
} from "@/lib/booking/schema";
import {
  addDays,
  addHours,
  bookingDays,
  closingTime,
  daysBetween,
  isBookable,
  istNow,
  lastBookableDate,
  slotStarts,
  timeLabel,
  toMinutes,
} from "@/lib/booking/slots";
import { BookingError, type Booking, type DayAvailability, type HoldResponse } from "@/lib/booking/types";
import { bookingEventsChangedSince, getEvent, listEvents, updateBookingEvent } from "../calendar";
import { db, type DB } from "../db";
import { bookings, type BookingRow } from "../db/schema";
import { sendEmail, type Email } from "../email/send";
import { bookingView, cancelledEmail, rescheduledEmail, type BookingView } from "../email/templates";
import { env } from "../env";
import { activityReport, logActivity, sinceDays } from "../activity";
import { actorNames, requireActor, requireOwnerPassword, type Actor } from "../owner-auth";
import { createOrder, verifyPaymentSignature, verifyWebhookSignature, type WebhookEvent } from "../razorpay";
import { bookingEventText, runEffects, runPendingEffects } from "./effects";
import { duePaise } from "./money";

/**
 * The booking engine. Rules:
 *  - A lane is taken by a confirmed booking, a live hold, or a calendar entry.
 *  - Holds last BOOKING.holdMinutes; they expire lazily (an old "held" row stops counting).
 *  - Every "is there room → take it" runs under a per-day Postgres advisory lock, so two
 *    people racing for the last lane can't both get it.
 *  - Confirming is idempotent: the browser callback and the Razorpay webhook may both
 *    arrive; the first one wins and runs the side effects (emails, calendar) once.
 *  - The visitor pays in full or an advance (BOOKING.advanceOptions); the balance is paid
 *    at the counter and recorded by the owner on the owner page.
 */

/** A payment landing just after the visitor's timer (slow UPI) still gets its lane. */
export const GRACE_MS = 3 * 60_000;
const MAX_HOLDS_PER_VISITOR = 3;

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

/** Rows occupying a lane at `now`. */
const active = (now: Date) =>
  or(
    eq(bookings.status, "confirmed"),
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
    status: "confirmed",
    packageId: r.packageId,
    date: r.date,
    start: r.start,
    end: r.end,
    people: r.people,
    lanes: r.lanes,
    customer: {
      name: r.name,
      phone: r.phone,
      email: r.email,
      blueName: r.blueName ?? undefined,
      redName: r.redName ?? undefined,
    },
    amount: r.amount / 100,
    total: r.total / 100,
    due: duePaise(r) / 100,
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
async function calendarFor(
  from: string,
  to: string,
  maxAgeMs: number,
  now = new Date(),
  /** Set when reading the calendar moved or cancelled a booking (the caller may re-read bookings). */
  out?: { changed: boolean },
): Promise<CalendarState> {
  const g = env().google;
  if (!g) return EMPTY_CALENDAR;
  const key = `${from}|${to}`;
  const hit = calendarCache.get(key);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.state;
  try {
    const { state, bookings: positions } = parseCalendar(await listEvents(g, from, to));
    calendarCache.set(key, { at: Date.now(), state });
    const changed = await reconcile(from, to, positions, now).catch((err) => {
      console.error("[calendar] reconcile failed", err);
      return 0;
    });
    if (out && changed) out.changed = true;
    return state;
  } catch (err) {
    console.error("[calendar] read failed", err);
    return hit?.state ?? EMPTY_CALENDAR;
  }
}

/**
 * Owner moved a booking event → move the booking. Deleted it → cancel the booking.
 * Returns how many bookings changed.
 */
async function reconcile(from: string, to: string, positions: BookingEventPosition[], now = new Date()) {
  const g = env().google;
  if (!g) return 0;
  let changed = 0;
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
    // Each change is a conditional update, so when several servers read the calendar at
    // once only one of them wins it and the customer gets one email.
    if (p.cancelled) {
      const [won] = await d
        .update(bookings)
        .set({ status: "cancelled" })
        .where(and(eq(bookings.id, r.id), eq(bookings.status, "confirmed")))
        .returning();
      if (!won) continue;
      changed++;
      console.log(`[calendar] ${r.code} cancelled from the calendar`);
      if (isUpcoming(r.date, r.start, now)) await notifyCustomer(cancelledEmail, won);
    } else if (p.date && p.start && p.end && (p.date !== r.date || p.start !== r.start || p.end !== r.end)) {
      const [won] = await d
        .update(bookings)
        .set({ date: p.date, start: p.start, end: p.end })
        .where(
          and(
            eq(bookings.id, r.id),
            eq(bookings.status, "confirmed"),
            eq(bookings.date, r.date),
            eq(bookings.start, r.start),
            eq(bookings.end, r.end),
          ),
        )
        .returning();
      if (!won) continue;
      changed++;
      console.log(`[calendar] ${r.code} moved to ${p.date} ${p.start}`);
      // a new day or start time is news to the customer; stretching the end isn't
      const moved = p.date !== r.date || p.start !== r.start;
      if (moved && (isUpcoming(r.date, r.start, now) || isUpcoming(p.date, p.start, now)))
        await notifyCustomer((v) => rescheduledEmail(v, { date: r.date, start: r.start }), won);
    }
  }
  return changed;
}

/** Still ahead of us (IST)? Tidying old events out of the calendar shouldn't email anyone. */
function isUpcoming(date: string, start: string, now: Date) {
  const t = istNow(now);
  return date > t.date || (date === t.date && toMinutes(start) > t.minutes);
}

async function notifyCustomer(template: (v: BookingView) => Email, row: BookingRow) {
  if (!row.email) return; // an old desk entry, from before the email was required
  const cfg = env();
  const testMode = row.provider === "mock" || !!cfg.razorpay?.keyId.startsWith("rzp_test_");
  await sendEmail(template(bookingView(row, cfg.siteUrl, testMode))).catch((err) =>
    console.error(`[calendar] email to ${row.code} failed`, err),
  );
}

// ------------------------------------------------------------------ availability

/** Milliseconds spent per part of a request, for the Server-Timing header. */
export type Timing = Record<string, number>;

const timed = async <T>(timing: Timing | undefined, name: string, work: Promise<T>): Promise<T> => {
  const t0 = performance.now();
  try {
    return await work;
  } finally {
    if (timing) timing[name] = performance.now() - t0;
  }
};

/** Most days one availability request can ask for (a month view, padded). */
export const MAX_RANGE_DAYS = 42;

/** The days a request asks for: the quick strip by default, or `from` + `days` (a month) within the year. */
function availabilityDays(now: Date, range?: { from?: string | null; days?: string | number | null }) {
  if (!range?.from) return bookingDays(now);
  const today = istNow(now).date;
  const last = lastBookableDate(now);
  const n = Number(range.days ?? MAX_RANGE_DAYS);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.from) || !Number.isInteger(n) || n < 1 || n > MAX_RANGE_DAYS)
    throw invalid("Bad date range.");
  if (range.from < today || range.from > last) throw invalid("Pick a date from today to a year ahead.");
  const count = Math.min(n, daysBetween(range.from, last) + 1);
  return Array.from({ length: count }, (_, i) => addDays(range.from!, i));
}

/**
 * Availability for the quick date strip (today + 13 days, IST by the server's clock), or
 * for a range within the year (a month in the calendar view). The calendar, the bookings
 * and the leftover-effects sweep are read side by side, so the slowest of them sets the
 * time (not their sum).
 */
export async function getAvailability(
  now = new Date(),
  timing?: Timing,
  range?: { from?: string | null; days?: string | number | null },
): Promise<DayAvailability[]> {
  const days = availabilityDays(now, range);
  const from = days[0];
  const to = days[days.length - 1];
  const d = await timed(timing, "db-connect", db());
  const readRows = () =>
    d
      .select({ date: bookings.date, start: bookings.start, end: bookings.end, lanes: bookings.lanes })
      .from(bookings)
      .where(and(gte(bookings.date, from), lte(bookings.date, to), active(now)));
  const cal = { changed: false };
  const [calendar, firstRows] = await Promise.all([
    timed(timing, "calendar", calendarFor(from, to, 30_000, now, cal)),
    timed(timing, "db", readRows()),
    // finish any emails / calendar events a crashed request left undone (at most once a minute)
    timed(
      timing,
      "sweep",
      runPendingEffects(now).catch((err) => console.error("[effects] sweep failed", err)),
    ),
  ]);
  // the calendar read just moved/cancelled a booking (owner's drag): count the new positions
  const rows = cal.changed ? await timed(timing, "db-reread", readRows()) : firstRows;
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

/** Why a website booking doesn't fit, in the visitor's words. */
function shortMessage(pkg: { name: string; format: string }, plan: Plan, short: { start: string; free: number }) {
  const at = timeLabel(short.start);
  if (short.free === 0)
    return plan.lanes === 1 ? "That lane just filled up. Pick another time." : `${at} is full now. Pick another time.`;
  if (pkg.format === "duo")
    return `Only 1 lane is free at ${at}. ${pkg.name} needs 2, one for each of you. Pick another time.`;
  return `Only ${short.free} lanes are free at ${at}; your group needs ${plan.lanes}${plan.hours > 1 ? " in each hour" : ""}. Pick another time.`;
}

/** Take the lanes for 10 minutes and open a payment order for them. */
export async function holdBooking(input: unknown, ctx: { ip?: string | null; now?: Date } = {}): Promise<HoldResponse> {
  const now = ctx.now ?? new Date();
  const cfg = env();
  if (!BOOKINGS_ENABLED) throw new BookingError("closed", "Online booking is paused. Call or WhatsApp us to book.");
  if (!cfg.razorpay && !cfg.mockPayments)
    throw new BookingError("closed", "Online payment isn't switched on yet. Call or WhatsApp us to book.");

  const parsed = holdRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues[0]?.message ?? "Check your details and try again.");
  const req = parsed.data;

  const pkg = activePackages(now).find((p) => p.id === req.packageId);
  if (!pkg) throw invalid("That experience isn't available right now.");
  const group = isGroup(pkg);
  const { minPeople, maxPeople } = BOOKING.group;
  if (group && (!req.people || req.people < minPeople || req.people > maxPeople))
    throw invalid(
      `For the Group package, pick ${minPeople} to ${maxPeople} people. Bigger groups: call or WhatsApp us.`,
    );
  // one lane per shooter; a big group in batches back to back (lib/booking/plan.ts)
  const plan = planFor(pkg, req.people);
  const price = priceFor(pkg, plan.people);
  if (req.date < istNow(now).date || req.date > lastBookableDate(now) || !slotStarts().includes(req.start))
    throw invalid("Pick a day and time from the list.");
  const span = spanOf(req.start, plan.hours);
  if (!span)
    throw invalid(
      `${plan.hours} batches from ${timeLabel(req.start)} run past closing (${timeLabel(closingTime())}). Pick an earlier time.`,
    );
  if (!isBookable(req.date, req.start, now))
    throw new BookingError("slot_full", "That time has just closed for booking. Pick another.");
  if (req.advance !== undefined && !advanceChoices(price, group ? plan.people : undefined).includes(req.advance))
    throw invalid("Pick one of the payment options.");
  const payNow = (req.advance ?? price) * 100;

  const calendar = await calendarFor(req.date, req.date, 0, now);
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

  const provider = cfg.razorpay ? "razorpay" : "mock";
  const holdMs = BOOKING.holdMinutes * 60_000;
  const row = await d.transaction(async (tx) => {
    await lockDay(tx, req.date);
    const taken = await tx
      .select({ start: bookings.start, end: bookings.end, lanes: bookings.lanes })
      .from(bookings)
      .where(and(eq(bookings.date, req.date), active(now)));
    const short = shortfall(req.start, span.end, plan.lanes, taken, calendar.blocks[req.date]);
    if (short) throw new BookingError("slot_full", shortMessage(pkg, plan, short));

    for (let attempt = 0; attempt < 6; attempt++) {
      const [inserted] = await tx
        .insert(bookings)
        .values({
          id: randomUUID(),
          code: newCode(),
          status: "held",
          packageId: pkg.id,
          people: plan.people,
          lanes: plan.lanes,
          amount: payNow,
          total: price * 100,
          date: req.date,
          start: req.start,
          end: span.end,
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
        notes: {
          bookingId: row.id,
          code: row.code,
          slot: `${row.date} ${row.start}–${row.end}`,
          package: group ? `${pkg.name} × ${plan.people} people` : pkg.name,
          payment: req.advance ? `advance of ${price}` : "full",
        },
      });
      payment = { provider: "razorpay", orderId: order.id, keyId: cfg.razorpay.keyId };
    } catch (err) {
      console.error("[razorpay] order failed", err);
      await d.update(bookings).set({ status: "released" }).where(eq(bookings.id, row.id));
      throw new BookingError("payment_failed", "Couldn't start the payment. Try again in a moment.");
    }
  } else {
    payment = { provider: "mock", orderId: `order_mock_${row.id.replace(/-/g, "").slice(0, 14)}` };
  }
  await d.update(bookings).set({ orderId: payment.orderId }).where(eq(bookings.id, row.id));

  return {
    bookingId: row.id,
    holdExpiresAt: row.holdExpiresAt.toISOString(),
    amount: row.amount,
    total: row.total,
    ...(req.advance ? { advance: req.advance } : {}),
    currency: "INR",
    payment,
  };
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
  const calendar = inTime(before) ? EMPTY_CALENDAR : await calendarFor(before.date, before.date, 0, now);

  const { row, changed } = await d.transaction(async (tx) => {
    await lockDay(tx, before.date);
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, id)).for("update");
    if (cur.status !== "held" && cur.status !== "released") return { row: cur, changed: false };

    let ok = inTime(cur);
    if (!ok) {
      const others = await tx
        .select({ start: bookings.start, end: bookings.end, lanes: bookings.lanes })
        .from(bookings)
        .where(and(eq(bookings.date, cur.date), ne(bookings.id, cur.id), active(now)));
      ok =
        !isDayClosed(cur.date, calendar) &&
        !shortfall(cur.start, cur.end, cur.lanes, others, calendar.blocks[cur.date]);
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

// ------------------------------------------------------------------ owner page

export type OwnerBooking = {
  id: string;
  code: string;
  /** cancelled: on the owner page or from the calendar · conflict: paid too late, refunded */
  status: "confirmed" | "cancelled" | "conflict";
  packageName: string;
  /** The Group package (people = everyone in it). */
  group: boolean;
  people: number;
  /** "Asha vs Rohan" for duo packages, the name otherwise. */
  players: string;
  date: string;
  start: string;
  end: string;
  name: string;
  phone: string;
  email: string;
  /** Lanes taken and how many hours (website bookings: 1 × 1). */
  lanes: number;
  hours: number;
  /** website = booked online · desk = added by the owner on this page */
  source: "website" | "desk";
  /** How `paid` came in: online via Razorpay (website), or cash/online at the desk. null = nothing yet. */
  paidVia: "razorpay" | "cash" | "online" | null;
  note: string | null;
  /** Rupees: the price, paid when booking, and still due at the counter. */
  total: number;
  paid: number;
  due: number;
  /** The balance recorded at the counter: when, how and by whom. */
  balanceCollectedAt: string | null;
  balanceMethod: "cash" | "online" | null;
  balanceCollectedBy: string | null;
  /** Desk entries: who added it. */
  createdBy: string | null;
  /** May the person viewing undo the counter payment? (owner: always; receptionist: their own, 15 min) */
  canUndo: boolean;
  /** May the person viewing cancel it? (the owner only, while it's confirmed) */
  canCancel: boolean;
  /** Cancelled on the owner page: when and by whom (null: not cancelled, or deleted from the calendar). */
  cancelledAt: string | null;
  cancelledBy: string | null;
  paymentId: string | null;
  refundId: string | null;
  createdAt: string;
};

/** A receptionist can undo their own counter entry for this long; the owner, any time. */
export const STAFF_UNDO_MS = 15 * 60_000;
/** How far back a receptionist sees past bookings (the owner sees 60 days). */
const STAFF_PAST_DAYS = 7;

const mayUndo = (r: BookingRow, actor: Actor, now: Date) =>
  r.status === "confirmed" &&
  !!r.balanceCollectedAt &&
  r.total > r.amount &&
  (actor.kind === "owner" ||
    (r.balanceCollectedBy === actor.id && now.getTime() - r.balanceCollectedAt.getTime() <= STAFF_UNDO_MS));

function toOwner(r: BookingRow, actor: Actor, names: Map<string, string>, now: Date): OwnerBooking {
  const pkg = PACKAGES.find((p) => p.id === r.packageId);
  const duo = pkg?.format === "duo";
  return {
    id: r.id,
    code: r.code,
    status: r.status as OwnerBooking["status"],
    packageName: r.packageName || pkg?.name || r.packageId,
    group: !!pkg && isGroup(pkg),
    people: r.people,
    players: duo ? `${r.blueName || r.name.split(" ")[0]} vs ${r.redName || "Player Red"}` : r.name,
    date: r.date,
    start: r.start,
    end: r.end,
    name: r.name,
    phone: r.phone,
    email: r.email,
    lanes: r.lanes,
    hours: (toMinutes(r.end) - toMinutes(r.start)) / 60,
    source: r.provider === "admin" ? "desk" : "website",
    paidVia: r.provider === "admin" ? (r.paidVia ?? null) : r.amount > 0 ? "razorpay" : null,
    note: r.note,
    total: r.total / 100,
    paid: r.amount / 100,
    due: r.status === "confirmed" ? duePaise(r) / 100 : 0,
    balanceCollectedAt: r.balanceCollectedAt?.toISOString() ?? null,
    balanceMethod: r.balanceMethod ?? null,
    balanceCollectedBy: r.balanceCollectedBy ? (names.get(r.balanceCollectedBy) ?? "Removed staff") : null,
    createdBy: r.createdBy ? (names.get(r.createdBy) ?? "Removed staff") : null,
    canUndo: mayUndo(r, actor, now),
    canCancel: actor.kind === "owner" && r.status === "confirmed",
    cancelledAt: r.cancelledAt?.toISOString() ?? null,
    cancelledBy: r.cancelledBy ? (names.get(r.cancelledBy) ?? "Removed staff") : null,
    paymentId: r.paymentId,
    refundId: r.refundId,
    createdAt: r.createdAt.toISOString(),
  };
}

/**
 * The owner page's list, straight from the database: every paid booking (confirmed,
 * cancelled from the calendar, or refunded as too late), by slot, from the last 60 days
 * onwards for the owner, 7 days for a receptionist.
 */
export async function ownerBookings(key: string, session: string, now = new Date()) {
  const { actor } = await requireActor(key, session, now);
  const d = await db();
  const from = addDays(istNow(now).date, actor.kind === "owner" ? -60 : -STAFF_PAST_DAYS);
  const rows = await d
    .select()
    .from(bookings)
    .where(and(inArray(bookings.status, ["confirmed", "cancelled", "conflict"]), gte(bookings.date, from)))
    .orderBy(bookings.date, bookings.start, bookings.createdAt)
    .limit(2000);
  const names = await actorNames();
  return rows.map((r) => toOwner(r, actor, names, now));
}

/**
 * The customer paid the balance at the counter (method), or it's undone (method null):
 * the owner any time, a receptionist only their own entry within 15 minutes. Recorded on
 * the booking with who did it, logged on the Activity tab; the calendar's "DUE" tag follows.
 * Two devices tapping at once record it once.
 */
export async function collectBalance(input: unknown, session: string, now = new Date()): Promise<OwnerBooking> {
  const parsed = collectRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid("Bad request.");
  const { key, bookingId, method } = parsed.data;
  const { actor } = await requireActor(key, session, now);

  const d = await db();
  const [before] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!before) throw invalid("We couldn't find that booking.");
  if (before.status !== "confirmed") throw invalid("Only confirmed bookings have a balance to collect.");
  if (before.total <= before.amount) throw invalid("This booking was paid in full. Nothing is due.");
  const names = await actorNames();
  const balance = before.total - before.amount;

  if (method) {
    // only the first tap counts (another device may have recorded it a moment ago)
    const [row] = await d
      .update(bookings)
      .set({ balanceCollectedAt: now, balanceMethod: method, balanceCollectedBy: actor.id })
      .where(and(eq(bookings.id, bookingId), isNull(bookings.balanceCollectedAt)))
      .returning();
    if (!row) return toOwner(before, actor, names, now);
    await logActivity(
      { actor: actor.id, action: "collect", bookingId: row.id, bookingCode: row.code, amount: balance, method },
      now,
    );
    await syncDueTag(row);
    return toOwner(row, actor, names, now);
  }

  if (!before.balanceCollectedAt) return toOwner(before, actor, names, now);
  if (!mayUndo(before, actor, now))
    throw invalid(
      before.balanceCollectedBy === actor.id
        ? "It's been more than 15 minutes. Ask the owner to undo it."
        : "Only the owner (or whoever recorded it, within 15 minutes) can undo this.",
    );
  const [row] = await d
    .update(bookings)
    .set({ balanceCollectedAt: null, balanceMethod: null, balanceCollectedBy: null })
    .where(and(eq(bookings.id, bookingId), eq(bookings.balanceCollectedAt, before.balanceCollectedAt)))
    .returning();
  if (!row) {
    const [cur] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
    return toOwner(cur, actor, names, now);
  }
  await logActivity(
    {
      actor: actor.id,
      action: "undo",
      bookingId: row.id,
      bookingCode: row.code,
      amount: balance,
      method: before.balanceMethod,
    },
    now,
  );
  await syncDueTag(row);
  return toOwner(row, actor, names, now);
}

/** The calendar event's title shows "DUE ₹…" until the balance is in. */
async function syncDueTag(row: BookingRow) {
  const g = env().google;
  if (g && row.calendarEventId) {
    const text = bookingEventText(row, env());
    await updateBookingEvent(g, row.calendarEventId, { title: text.title, description: text.description }).catch(
      (err) => console.error(`[calendar] couldn't update ${row.code}`, err),
    );
  }
}

/**
 * The Activity tab: the log and a per-person summary (money in by cash / online, desk
 * bookings, undos) for today or the last 7 / 30 days. The owner sees everyone (or one
 * person); a receptionist sees only their own.
 */
export async function ownerActivity(
  key: string,
  session: string,
  input: { days?: unknown; actor?: unknown },
  now = new Date(),
) {
  const { actor } = await requireActor(key, session, now);
  const days = [1, 7, 30].includes(Number(input.days)) ? Number(input.days) : 1;
  const who =
    actor.kind === "owner" ? (typeof input.actor === "string" && input.actor ? input.actor : undefined) : actor.id;
  return activityReport(await actorNames(), sinceDays(actor.kind === "owner" ? days : 1, now), who);
}

// ------------------------------------------------------------------ desk entries (owner adds by hand)

/** How far ahead the owner can add a booking by hand (the website offers 14 days). */
const DESK_DAYS_AHEAD = BOOKING.deskDaysAhead;

function assertDeskDate(date: string, now: Date) {
  const today = istNow(now).date;
  if (date < today || date > addDays(today, DESK_DAYS_AHEAD - 1))
    throw invalid(`Pick a date from today to ${DESK_DAYS_AHEAD} days ahead.`);
}

/**
 * Lanes left in every slot of one day, for the owner's "new booking" form. Unlike the
 * website, today's earlier slots stay pickable (a walk-in written down after it started).
 */
export async function ownerSlots(key: string, session: string, date: string, now = new Date()) {
  await requireActor(key, session, now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw invalid("Bad date.");
  assertDeskDate(date, now);
  const calendar = await calendarFor(date, date, 0, now);
  const d = await db();
  const rows = await d
    .select({ start: bookings.start, end: bookings.end, lanes: bookings.lanes })
    .from(bookings)
    .where(and(eq(bookings.date, date), active(now)));
  const closed = isDayClosed(date, calendar);
  return {
    date,
    closed,
    slots: slotStarts().map((start) => ({
      start,
      lanesLeft: closed ? 0 : Math.max(0, BOOKING.lanes - lanesTaken(start, rows, calendar.blocks[date])),
    })),
  };
}

/**
 * A booking added by hand on the owner page (walk-in, phone, franchise, a group): it takes
 * its lanes like any booking (no overbooking, checked hour by hour under the day lock),
 * goes into the calendar, and emails the customer their confirmation and the owner an
 * alert, like a website booking. The owner can set any price and name a custom package;
 * a receptionist books a site package at its price. Whatever isn't paid now shows as due.
 * A retry with the same `requestId` (the connection dropped) returns the same booking.
 */
export async function createDeskBooking(input: unknown, session: string, now = new Date()): Promise<OwnerBooking> {
  const parsed = deskBookingSchema.safeParse(input);
  if (!parsed.success) throw invalid(parsed.error.issues[0]?.message ?? "Check the details and try again.");
  const req = parsed.data;
  const { actor } = await requireActor(req.key, session, now);

  const custom = req.packageId === CUSTOM_PACKAGE;
  const pkg = custom ? undefined : PACKAGES.find((p) => p.id === req.packageId);
  if (!custom && !pkg) throw invalid("Pick a package.");
  // lanes: one per shooter. Solo: as picked. Duo: 2 per pair. Group: the people spread over the hours picked.
  let lanes = req.lanes;
  let people: number = pkg?.people ?? 1;
  if (pkg && isGroup(pkg)) {
    const n = req.people ?? 0;
    if (n < BOOKING.group.minPeople)
      throw invalid(`Enter how many people (at least ${BOOKING.group.minPeople}) for the Group package.`);
    lanes = Math.ceil(n / req.hours);
    if (lanes > BOOKING.lanes)
      throw invalid(
        `${n} people need at least ${Math.ceil(n / BOOKING.lanes)} hours (${BOOKING.lanes} lanes an hour). Pick more hours.`,
      );
    people = n;
  } else if (pkg?.format === "duo") {
    if (lanes % 2) throw invalid(`${pkg.name} takes 2 lanes per pair. Pick 1, 2 or 3 pairs.`);
    people = lanes;
  }
  // receptionists book a site package at its price; discounts, franchise rates and custom packages are the owner's call
  if (actor.kind !== "owner") {
    if (!pkg) throw invalid("Only the owner can add a custom package.");
    const listPrice = isGroup(pkg)
      ? pkg.price * people
      : pkg.format === "duo"
        ? pkg.price * (lanes / 2) * req.hours
        : pkg.price * lanes * req.hours;
    if (req.price !== listPrice) throw invalid("Only the owner can change the price.");
  }
  assertDeskDate(req.date, now);
  if (!slotStarts().includes(req.start)) throw invalid("Pick a time from the list.");
  const end = addHours(req.start, req.hours);
  if (end > closingTime())
    throw invalid(`That runs past closing. Pick fewer hours (the range closes at ${timeLabel(closingTime())}).`);
  const span = slotStarts().filter((s) => s >= req.start && s < end);
  const requestKey = req.requestId ? `desk_${req.requestId}` : null;

  const calendar = await calendarFor(req.date, req.date, 0, now);
  if (isDayClosed(req.date, calendar)) throw new BookingError("slot_full", "The range is closed that day (calendar).");

  const d = await db();
  const { row, fresh } = await d.transaction(async (tx) => {
    await lockDay(tx, req.date);
    // the same form sent twice (a retry after the connection dropped): it's already booked
    if (requestKey) {
      const [already] = await tx.select().from(bookings).where(eq(bookings.orderId, requestKey));
      if (already) return { row: already, fresh: false };
    }
    const taken = await tx
      .select({ start: bookings.start, end: bookings.end, lanes: bookings.lanes })
      .from(bookings)
      .where(and(eq(bookings.date, req.date), active(now)));
    // every hour of the span needs that many lanes free, right now (under the day lock)
    for (const s of span) {
      const free = BOOKING.lanes - lanesTaken(s, taken, calendar.blocks[req.date]);
      if (free < lanes)
        throw new BookingError(
          "slot_full",
          free <= 0
            ? `${timeLabel(s)} is full. Pick another time.`
            : `Only ${free} lane${free === 1 ? "" : "s"} free at ${timeLabel(s)}. Book fewer lanes or another time.`,
        );
    }
    for (let attempt = 0; attempt < 6; attempt++) {
      const [inserted] = await tx
        .insert(bookings)
        .values({
          id: randomUUID(),
          code: newCode(),
          status: "confirmed",
          packageId: pkg?.id ?? CUSTOM_PACKAGE,
          packageName: custom ? req.packageName : null,
          people,
          lanes,
          amount: req.paid * 100,
          total: req.price * 100,
          paidVia: req.paid > 0 ? req.paidVia : null,
          note: req.note || null,
          date: req.date,
          start: req.start,
          end,
          name: req.name,
          phone: req.phone,
          email: req.email.toLowerCase(),
          blueName: pkg?.format === "duo" ? req.blueName || null : null,
          redName: pkg?.format === "duo" ? req.redName || null : null,
          holdExpiresAt: now,
          provider: "admin",
          orderId: requestKey,
          createdBy: actor.id,
          createdAt: now,
          confirmedAt: now,
        })
        .onConflictDoNothing({ target: bookings.code })
        .returning();
      if (inserted) return { row: inserted, fresh: true };
    }
    throw new Error("Couldn't allocate a booking code");
  });

  if (fresh) {
    // calendar event, customer confirmation, owner alert (the sweep retries any that fail)
    await runEffects(row.id).catch((err) => console.error("[effects]", row.code, err));
    await logActivity(
      {
        actor: actor.id,
        action: "desk_booking",
        bookingId: row.id,
        bookingCode: row.code,
        amount: row.amount,
        method: row.paidVia,
        detail: `${row.name} · ${row.packageName || pkg?.name}${pkg && isGroup(pkg) ? ` × ${row.people} people` : ""} · ${row.date} ${row.start}–${row.end}${row.lanes > 1 ? ` · ${row.lanes} lanes` : ""} · price ₹${row.total / 100}`,
      },
      now,
    );
  }
  const [latest] = await d.select().from(bookings).where(eq(bookings.id, row.id));
  return toOwner(latest ?? row, actor, await actorNames(), now);
}

// ------------------------------------------------------------------ cancel (owner only)

/**
 * The owner cancels a booking from the owner page, after a warning and their password.
 * The lanes come free at once (a cancelled booking doesn't count), its calendar event is
 * removed, and a customer with an upcoming slot gets a "cancelled" email. Money isn't
 * refunded here: the owner refunds by hand (cash, or from Razorpay) if they want to.
 * Two devices cancelling at once cancel it once.
 */
export async function cancelBooking(input: unknown, session: string, now = new Date()): Promise<OwnerBooking> {
  const parsed = cancelRequestSchema.safeParse(input);
  if (!parsed.success) throw invalid("Bad request.");
  const { key, bookingId, password } = parsed.data;
  const actor = await requireOwnerPassword(key, session, password, now);

  const d = await db();
  const [before] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!before) throw invalid("We couldn't find that booking.");
  const names = await actorNames();
  if (before.status === "cancelled") return toOwner(before, actor, names, now); // already done
  if (before.status !== "confirmed") throw invalid("Only confirmed bookings can be cancelled.");

  const [row] = await d
    .update(bookings)
    .set({ status: "cancelled", cancelledAt: now, cancelledBy: actor.id })
    .where(and(eq(bookings.id, bookingId), eq(bookings.status, "confirmed")))
    .returning();
  if (!row) {
    const [cur] = await d.select().from(bookings).where(eq(bookings.id, bookingId));
    return toOwner(cur, actor, names, now);
  }

  await logActivity(
    {
      actor: actor.id,
      action: "cancel",
      bookingId: row.id,
      bookingCode: row.code,
      amount: row.amount + (row.balanceCollectedAt ? row.total - row.amount : 0),
      method: null,
      detail: `${row.name} · ${row.date} ${row.start}–${row.end}${row.lanes > 1 ? ` · ${row.lanes} lanes` : ""}`,
    },
    now,
  );
  // calendar event out (retried by the sweep if Google is down), then tell the customer
  await runEffects(row.id).catch((err) => console.error("[effects]", row.code, err));
  if (isUpcoming(row.date, row.start, now)) await notifyCustomer(cancelledEmail, row);
  const [latest] = await d.select().from(bookings).where(eq(bookings.id, row.id));
  return toOwner(latest ?? row, actor, names, now);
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

// ------------------------------------------------------------------ scheduled sync

/**
 * The key the scheduled job sends (netlify/functions/calendar-sync.mts derives the same
 * one). Only exists when BOOKING_SECRET is set, so there's no default to guess.
 */
export const syncKey = (secret = process.env.BOOKING_SECRET ?? "") =>
  secret ? createHash("sha256").update(`calendar-sync|${secret}`).digest("hex") : "";

/**
 * Every 30 minutes: if a booking event changed in the owner's calendar (moved, deleted),
 * apply it across the whole bookable year and email the customer, even when nobody is on
 * the site. Nothing changed (the usual case) → one Google call, the database stays asleep.
 */
export async function syncCalendar(key: string, now = new Date()) {
  const want = syncKey();
  const a = Buffer.from(key);
  const b = Buffer.from(want);
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) throw new BookingError("invalid", "Not found.");
  const g = env().google;
  if (!g) return { ok: true, changed: 0 };
  // Ask Google first (no database): did any booking event change since the last run?
  // The database bills for every hour it's awake, so it's only woken when there's work.
  const changed = await bookingEventsChangedSince(g, new Date(now.getTime() - SYNC_LOOKBACK_MS));
  if (!changed) return { ok: true, changed: 0 };
  clearCalendarCache();
  await getAvailability(now);
  // the rest of the year too: a booking months ahead that the owner moved or deleted
  const today = istNow(now).date;
  await calendarFor(addDays(today, BOOKING.stripDays), lastBookableDate(now), 0, now);
  return { ok: true, changed };
}

/** The scheduled sync runs every 30 minutes; look back a little further so nothing slips between runs. */
const SYNC_LOOKBACK_MS = 40 * 60_000;

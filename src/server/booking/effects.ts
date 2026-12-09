import "server-only";
import { and, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { formatPhone } from "@/lib/booking/schema";
import { createBookingEvent, deleteBookingEvent } from "../calendar";
import { db } from "../db";
import { bookings, type BookingRow, type NewBookingRow } from "../db/schema";
import { sendEmail } from "../email/send";
import { bookingView, confirmationEmail, ownerAlertEmail, ownerConflictEmail, refundEmail } from "../email/templates";
import { env, type Env } from "../env";
import { actorNames } from "../owner-auth";
import { refundPayment } from "../razorpay";

/**
 * What happens after a booking settles, each step at most once:
 *   confirmed → calendar event, customer email (+ .ics), owner alert
 *   conflict  → refund, customer "refunded" email, owner alert
 *   cancelled on the owner page → its calendar event removed
 * A short lock on the row stops the browser callback and the webhook doing it twice.
 * Each step records its own success, so a failed step is retried by the sweep
 * (runPendingEffects) without repeating the ones that worked.
 */
const isTest = (row: BookingRow, cfg: Env) =>
  row.provider === "mock" || (row.provider === "razorpay" && !!cfg.razorpay?.keyId.startsWith("rzp_test_"));

/**
 * Title and notes of a booking's event in the owner's calendar. A balance still due is
 * in the title ("DUE ₹1,499"), so the counter sees it at a glance on the phone.
 */
export function bookingEventText(row: BookingRow, cfg: Env) {
  const v = bookingView(row, cfg.siteUrl, isTest(row, cfg));
  const desk = row.provider === "admin";
  const paidLine = desk
    ? row.amount > 0
      ? `Paid ${v.amount} at the desk (${row.paidVia ?? ""})`
      : "Nothing paid yet"
    : v.advance
      ? `Advance ${v.amount} paid online · ${row.paymentId ?? ""}`
      : `Paid ${v.amount} online · ${row.paymentId ?? ""}`;
  return {
    title: `${v.test ? "[TEST] " : ""}${desk ? "DESK · " : ""}${v.group ? "" : row.lanes > 1 ? `${row.lanes} lanes · ` : ""}${v.pkgName}${v.group ? ` · ${row.people} people · ${row.lanes} lanes` : ""} · ${v.players} · ${row.code}${v.due ? ` · DUE ${v.dueText}` : ""}`,
    description: [
      ...[
        [row.name, row.phone ? formatPhone(row.phone) : "", row.email].filter(Boolean).join(" · "),
        v.loadout ? `${v.pkgLine} · ${v.loadout}` : v.pkgLine,
        v.group ? `${v.groupLine} · ${v.time}` : row.lanes > 1 ? `${row.lanes} lanes · ${v.time}` : "",
        desk ? `Price ${row.total === 0 ? "no charge" : v.total}` : "",
        paidLine,
        v.advance
          ? row.balanceCollectedAt
            ? `Balance ${v.balanceText} paid at the counter (${row.balanceMethod ?? ""})`
            : `DUE AT THE COUNTER: ${v.dueText}`
          : "",
        row.note ? `Note: ${row.note}` : "",
      ].filter(Boolean),
      "",
      desk
        ? "Added on the owner page. Drag this event to reschedule. Cancel on the owner page (or delete this event)."
        : "Booked on the website. Drag this event to reschedule. Cancel on the owner page (or delete this event).",
    ].join("\n"),
  };
}

export async function runEffects(id: string) {
  const cfg = env();
  const d = await db();
  const now = new Date();

  const [row] = await d
    .update(bookings)
    .set({ effectsLockUntil: new Date(now.getTime() + 60_000) })
    .where(and(eq(bookings.id, id), or(isNull(bookings.effectsLockUntil), lt(bookings.effectsLockUntil, now))))
    .returning();
  if (!row) return; // someone else is on it

  const patch: Partial<NewBookingRow> = {};
  try {
    const v = bookingView(row, cfg.siteUrl, isTest(row, cfg));
    const owners = cfg.ownerEmail
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const steps: Promise<unknown>[] = [];

    if (row.status === "confirmed") {
      if (!row.calendarEventId && cfg.google) {
        steps.push(
          createBookingEvent(cfg.google, {
            bookingId: row.id,
            date: row.date,
            start: row.start,
            end: row.end,
            ...bookingEventText(row, cfg),
          }).then((eventId) => (patch.calendarEventId = eventId)),
        );
      }
      if (!row.customerEmailedAt)
        steps.push(sendEmail(confirmationEmail(v)).then(() => (patch.customerEmailedAt = new Date())));
      if (!row.ownerEmailedAt) {
        // a desk booking says who added it (the owner, or which receptionist)
        const addedBy = row.createdBy ? ((await actorNames()).get(row.createdBy) ?? "Removed staff") : undefined;
        steps.push(
          (owners.length ? sendEmail(ownerAlertEmail(v, owners, !!cfg.google, addedBy)) : Promise.resolve()).then(
            () => (patch.ownerEmailedAt = new Date()),
          ),
        );
      }
    }

    // cancelled on the owner page: take its event out of the calendar
    if (row.status === "cancelled" && row.cancelledBy && row.calendarEventId && cfg.google)
      steps.push(deleteBookingEvent(cfg.google, row.calendarEventId).then(() => (patch.calendarEventId = null)));

    if (row.status === "conflict") {
      let refundId = row.refundId;
      if (!refundId && row.provider === "mock") refundId = patch.refundId = `rfnd_mock_${row.code.slice(4)}`;
      if (!refundId && row.provider === "razorpay" && cfg.razorpay && row.paymentId) {
        try {
          const r = await refundPayment(cfg.razorpay, row.paymentId, row.amount, {
            bookingId: row.id,
            reason: "Paid after the hold ended; slot was full",
          });
          refundId = patch.refundId = r.id;
        } catch (err) {
          console.error(`[razorpay] refund failed for ${row.code}`, err);
        }
      }
      if (!row.customerEmailedAt)
        steps.push(sendEmail(refundEmail(v, !!refundId)).then(() => (patch.customerEmailedAt = new Date())));
      if (!row.ownerEmailedAt)
        steps.push(
          (owners.length ? sendEmail(ownerConflictEmail(v, owners, refundId)) : Promise.resolve()).then(
            () => (patch.ownerEmailedAt = new Date()),
          ),
        );
    }

    for (const r of await Promise.allSettled(steps))
      if (r.status === "rejected") console.error(`[effects] ${row.code}:`, r.reason);
  } finally {
    await d
      .update(bookings)
      .set({ ...patch, effectsLockUntil: null })
      .where(eq(bookings.id, id));
  }
}

let lastSweep = 0;

/** Retry unfinished effects from the last two days. Cheap; runs at most once a minute. */
export async function runPendingEffects(now = new Date()) {
  if (Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  const cfg = env();
  const d = await db();
  const rows = await d
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      or(
        and(
          inArray(bookings.status, ["confirmed", "conflict"]),
          gt(bookings.createdAt, new Date(now.getTime() - 2 * 86_400_000)),
          or(
            isNull(bookings.customerEmailedAt),
            isNull(bookings.ownerEmailedAt),
            cfg.google ? and(eq(bookings.status, "confirmed"), isNull(bookings.calendarEventId)) : sql`false`,
            and(eq(bookings.status, "conflict"), eq(bookings.provider, "razorpay"), isNull(bookings.refundId)),
          ),
        ),
        // cancelled on the owner page while Google was unreachable: its event is still there
        cfg.google
          ? and(
              eq(bookings.status, "cancelled"),
              isNotNull(bookings.cancelledBy),
              isNotNull(bookings.calendarEventId),
              gt(bookings.cancelledAt, new Date(now.getTime() - 2 * 86_400_000)),
            )
          : sql`false`,
      ),
    )
    .limit(10);
  for (const r of rows) await runEffects(r.id).catch((err) => console.error("[effects] sweep", err));
}

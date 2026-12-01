import "server-only";
import { and, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { formatPhone } from "@/lib/booking/schema";
import { createBookingEvent } from "../calendar";
import { db } from "../db";
import { bookings, type NewBookingRow } from "../db/schema";
import { sendEmail } from "../email/send";
import {
  bookingView,
  confirmationEmail,
  ownerAlertEmail,
  ownerConflictEmail,
  ownerUpiCheckEmail,
  refundEmail,
  upiRejectedEmail,
} from "../email/templates";
import { env } from "../env";
import { refundPayment } from "../razorpay";

/**
 * What happens after a booking settles, each step at most once:
 *   confirmed → calendar event, customer email (+ .ics), owner alert
 *   conflict  → refund, customer "refunded" email, owner alert
 *   pending   → owner "check your UPI app" alert (direct UPI)
 *   rejected  → customer "we couldn't find your payment" email (direct UPI)
 * A short lock on the row stops the browser callback and the webhook doing it twice.
 * Each step records its own success, so a failed step is retried by the sweep
 * (runPendingEffects) without repeating the ones that worked.
 */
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
    const testMode = row.provider === "mock" || !!cfg.razorpay?.keyId.startsWith("rzp_test_");
    const v = bookingView(row, cfg.siteUrl, testMode);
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
            title: `${testMode ? "[TEST] " : ""}${v.pkg.name} · ${v.players} · ${row.code}`,
            description: [
              `${row.name} · ${formatPhone(row.phone)} · ${row.email}`,
              `${v.pkg.name} (${v.pkg.people} ${v.pkg.people > 1 ? "people" : "person"}) · ${v.loadout}`,
              `Paid ${v.amount} online · ${row.paymentId ?? ""}`,
              ``,
              `Booked on the website. Drag this event to reschedule; delete it to cancel.`,
            ].join("\n"),
          }).then((eventId) => (patch.calendarEventId = eventId)),
        );
      }
      if (!row.customerEmailedAt)
        steps.push(sendEmail(confirmationEmail(v)).then(() => (patch.customerEmailedAt = new Date())));
      if (!row.ownerEmailedAt)
        steps.push(
          (owners.length ? sendEmail(ownerAlertEmail(v, owners, !!cfg.google)) : Promise.resolve()).then(
            () => (patch.ownerEmailedAt = new Date()),
          ),
        );
    }

    if (row.status === "pending" && !row.ownerEmailedAt) {
      const ownerUrl = cfg.ownerKey ? `${cfg.siteUrl}/owner/${cfg.ownerKey}` : "";
      steps.push(
        (owners.length ? sendEmail(ownerUpiCheckEmail(v, owners, ownerUrl)) : Promise.resolve()).then(
          () => (patch.ownerEmailedAt = new Date()),
        ),
      );
    }

    if (row.status === "rejected" && !row.customerEmailedAt)
      steps.push(sendEmail(upiRejectedEmail(v)).then(() => (patch.customerEmailedAt = new Date())));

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
          (owners.length
            ? sendEmail(ownerConflictEmail(v, owners, refundId, row.provider === "upi"))
            : Promise.resolve()
          ).then(() => (patch.ownerEmailedAt = new Date())),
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
      and(
        inArray(bookings.status, ["confirmed", "conflict", "pending", "rejected"]),
        gt(bookings.createdAt, new Date(now.getTime() - 2 * 86_400_000)),
        or(
          and(inArray(bookings.status, ["confirmed", "conflict", "rejected"]), isNull(bookings.customerEmailedAt)),
          and(inArray(bookings.status, ["confirmed", "conflict", "pending"]), isNull(bookings.ownerEmailedAt)),
          cfg.google ? and(eq(bookings.status, "confirmed"), isNull(bookings.calendarEventId)) : sql`false`,
          and(eq(bookings.status, "conflict"), eq(bookings.provider, "razorpay"), isNull(bookings.refundId)),
        ),
      ),
    )
    .limit(10);
  for (const r of rows) await runEffects(r.id).catch((err) => console.error("[effects] sweep", err));
}

import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

/**
 * One row per booking attempt. A row starts as a 10-minute "held" lane and becomes
 * "confirmed" once paid. Holds expire lazily: an old "held" row simply stops counting
 * (see ACTIVE in service.ts), so nothing has to sweep them.
 *
 *   held ──paid──▶ confirmed ──owner deletes event──▶ cancelled
 *     │
 *     ├─back / closed──▶ released
 *     ├─paid after the hold, lane gone──▶ conflict (auto-refund)
 *     └─UPI: UTR entered──▶ pending ──owner verifies──▶ confirmed
 *                                    └─owner rejects──▶ rejected
 * (A UPI hold that expired without a UTR can still be verified by the owner, from the
 * booking code in the payment note, if a lane is free.)
 */
export const bookings = pgTable(
  "bookings",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    status: text("status", {
      enum: ["held", "pending", "confirmed", "released", "conflict", "cancelled", "rejected"],
    }).notNull(),

    packageId: text("package_id").notNull(),
    people: integer("people").notNull(),
    /** In paise. */
    amount: integer("amount").notNull(),

    /** IST calendar date and "HH:MM" times; the owner can move them from the calendar. */
    date: text("date").notNull(),
    start: text("start_time").notNull(),
    end: text("end_time").notNull(),

    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    blueName: text("blue_name"),
    redName: text("red_name"),

    holdExpiresAt: timestamp("hold_expires_at", tz).notNull(),
    provider: text("provider", { enum: ["mock", "razorpay", "upi"] }).notNull(),
    orderId: text("order_id").unique(),
    paymentId: text("payment_id"),
    refundId: text("refund_id"),
    /** UPI: the 12-digit UPI reference (UTR) the visitor entered, and when. */
    utr: text("utr").unique(),
    utrAt: timestamp("utr_at", tz),

    /** Side effects, done once each (see effects.ts). */
    calendarEventId: text("calendar_event_id"),
    customerEmailedAt: timestamp("customer_emailed_at", tz),
    ownerEmailedAt: timestamp("owner_emailed_at", tz),
    effectsLockUntil: timestamp("effects_lock_until", tz),

    /** Salted hash, for "too many holds" limits. */
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", tz),
    updatedAt: timestamp("updated_at", tz)
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("bookings_date_status_idx").on(t.date, t.status), index("bookings_ip_idx").on(t.ipHash, t.status)],
);

export type BookingRow = typeof bookings.$inferSelect;
export type NewBookingRow = typeof bookings.$inferInsert;

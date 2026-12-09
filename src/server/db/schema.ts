import { boolean, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

/**
 * One row per booking attempt. A row starts as a 10-minute "held" lane and becomes
 * "confirmed" once paid. Holds expire lazily: an old "held" row simply stops counting
 * (see ACTIVE in service.ts), so nothing has to sweep them.
 *
 *   held ──paid──▶ confirmed ──owner deletes the event, or cancels on the owner page──▶ cancelled
 *     │
 *     ├─back / closed──▶ released
 *     └─paid after the hold, lane gone──▶ conflict (auto-refund)
 *
 * Money: `amount` is what was paid when booking (online on the website, or cash/online at
 * the desk for an entry the owner added: `paidVia`), `total` the price. The difference is
 * due at the counter until the owner records it on the owner page (`balanceCollectedAt` +
 * how it was paid).
 *
 * provider "admin" = added by hand on the owner page (walk-in, phone, franchise): starts
 * confirmed, takes its lanes like any booking, gets a calendar event, and emails the
 * customer and the owner like a website booking.
 */
export const bookings = pgTable(
  "bookings",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    status: text("status", {
      enum: ["held", "confirmed", "released", "conflict", "cancelled"],
    }).notNull(),

    packageId: text("package_id").notNull(),
    /** packageId "custom" (owner page): the name the owner typed instead of a package. */
    packageName: text("package_name"),
    people: integer("people").notNull(),
    /** Lanes this booking takes for its whole start–end (website: 1; the desk can book several). */
    lanes: integer("lanes").notNull().default(1),
    /** In paise: paid when booking (online on the website; cash/online at the desk). */
    amount: integer("amount").notNull(),
    /** In paise: the package price. total − amount is due at the counter. */
    total: integer("total").notNull(),
    /** The owner took the balance at the counter: when, and how. */
    balanceCollectedAt: timestamp("balance_collected_at", tz),
    /** Who recorded the balance ("owner" or a staff id), and who added a desk entry. */
    balanceCollectedBy: text("balance_collected_by"),
    createdBy: text("created_by"),
    /** cash, or online at the counter (UPI / QR / card). */
    balanceMethod: text("balance_method", { enum: ["cash", "online"] }),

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
    provider: text("provider", { enum: ["mock", "razorpay", "admin"] }).notNull(),
    /** Desk entries: how `amount` was paid (null = nothing paid yet). Website: Razorpay. */
    paidVia: text("paid_via", { enum: ["cash", "online"] }),
    /** Desk entries: the owner's note ("Franchise: …", "Walk-in"). */
    note: text("note"),
    /** Cancelled on the owner page (null when cancelled by deleting the calendar event). */
    cancelledAt: timestamp("cancelled_at", tz),
    cancelledBy: text("cancelled_by"),
    orderId: text("order_id").unique(),
    paymentId: text("payment_id"),
    refundId: text("refund_id"),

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

/**
 * The owner page's login: one row ("owner"). Only a salted scrypt hash of the password is
 * kept. `version` goes up on every password change or reset, which signs out every
 * session and kills older reset links.
 */
export const ownerAuth = pgTable("owner_auth", {
  id: text("id").primaryKey(),
  passwordHash: text("password_hash"),
  version: integer("version").notNull().default(0),
  resetSentAt: timestamp("reset_sent_at", tz),
  updatedAt: timestamp("updated_at", tz)
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type OwnerAuthRow = typeof ownerAuth.$inferSelect;

/**
 * Receptionists. The owner adds one by name and sends them an invite link; they set
 * their own password. `version` goes up when the owner sends a new invite or removes
 * them, which ends their sessions and kills older invite links. Removed staff stay
 * (inactive) so their name still shows against what they did.
 */
export const staff = pgTable("staff", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  version: integer("version").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", tz).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", tz),
});

export type StaffRow = typeof staff.$inferSelect;

/**
 * What everyone did on the owner page: money taken (and undone), desk entries, logins,
 * staff changes. `actor` is "owner" or a staff id; amounts in paise.
 */
export const activity = pgTable(
  "activity",
  {
    id: text("id").primaryKey(),
    at: timestamp("at", tz).notNull().defaultNow(),
    actor: text("actor").notNull(),
    action: text("action", {
      enum: ["collect", "undo", "desk_booking", "cancel", "login", "staff_added", "staff_invite", "staff_removed"],
    }).notNull(),
    bookingId: text("booking_id"),
    bookingCode: text("booking_code"),
    amount: integer("amount"),
    method: text("method"),
    detail: text("detail"),
  },
  (t) => [index("activity_at_idx").on(t.at), index("activity_actor_idx").on(t.actor, t.at)],
);

export type ActivityRow = typeof activity.$inferSelect;

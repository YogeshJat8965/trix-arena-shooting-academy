/**
 * Booking rules. Placeholders the client still has to confirm are marked TBC
 * (see CONFIRM in content/site.ts).
 */
export const BOOKING = {
  timeZone: "Asia/Kolkata",
  /** First and last slot start (24 h). 12 noon … 8 PM = 9 one-hour slots. */
  firstSlotHour: 12,
  lastSlotHour: 20,
  slotMinutes: 60,
  /** How far ahead people can book (days, including today). */
  daysAhead: 14,
  /** Same-day bookings close this many minutes before the slot starts. */
  cutoffMinutes: 30,
  /** Lanes per slot = bookings per slot. Confirmed by the client: 4. */
  lanes: 4,
  /** How long a lane is held while the visitor pays. */
  holdMinutes: 10,
  /** Direct UPI takes longer (switch apps, pay, come back, type the UTR). */
  upiHoldMinutes: 20,
  /** Weekdays the range is closed, 0 = Sunday. Confirmed: open every day. */
  closedWeekdays: [] as number[],
} as const;

/**
 * Master switch. NEXT_PUBLIC_BOOKINGS=off turns online booking into "call/WhatsApp to
 * book" (used while Razorpay KYC is pending).
 */
export const BOOKINGS_ENABLED = process.env.NEXT_PUBLIC_BOOKINGS !== "off";

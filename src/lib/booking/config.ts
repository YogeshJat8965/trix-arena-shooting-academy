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
  /** How far ahead people can book (days, including today): a year. */
  daysAhead: 365,
  /** The quick date strip in the booking flow (and the first availability fetch). Later
   *  dates are picked from a month calendar, fetched a month at a time. */
  stripDays: 14,
  /** Same-day bookings close this many minutes before the slot starts. */
  cutoffMinutes: 30,
  /** Lanes per slot = bookings per slot. Confirmed by the client: 7. */
  lanes: 7,
  /** How long a lane is held while the visitor pays. */
  holdMinutes: 10,
  /**
   * Advance amounts (₹) offered next to paying in full; the rest is paid at the counter.
   * Confirmed by the client. Advances are non-refundable (see content/policies.ts).
   */
  advanceOptions: [500, 1000],
  /**
   * The Group package (confirmed by the client): one lane per person, 3–21 people online
   * (one person is Solo, two are the duo packages).
   * More than `lanes` people shoot in equal batches, back to back (10 = 5 + 5, two hours).
   * Bigger groups call or WhatsApp. The advance is per person.
   */
  group: { minPeople: 3, maxPeople: 21, advancePerPerson: 500 },
  /** How far ahead the owner can add a booking by hand on the owner page (days). */
  deskDaysAhead: 365,
  /** Weekdays the range is closed, 0 = Sunday. Confirmed: open every day. */
  closedWeekdays: [] as number[],
} as const;

/**
 * Master switch. NEXT_PUBLIC_BOOKINGS=off turns online booking into "call/WhatsApp to
 * book" (used while Razorpay KYC is pending).
 */
export const BOOKINGS_ENABLED = process.env.NEXT_PUBLIC_BOOKINGS !== "off";

/**
 * What the visitor can pay online instead of the full price: one of the advances (if it's
 * less than the price), or for a group, the advance per person (`groupPeople` given).
 */
export function advanceChoices(price: number, groupPeople?: number): number[] {
  if (groupPeople) {
    const a = BOOKING.group.advancePerPerson * groupPeople;
    return a < price ? [a] : [];
  }
  return BOOKING.advanceOptions.filter((a) => a < price);
}

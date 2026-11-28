/**
 * The booking API contract between the UI and the server (src/server/booking).
 * Dates are IST calendar dates ("YYYY-MM-DD"), times are IST "HH:MM" slot starts.
 */

export type SlotStatus = "open" | "few" | "full" | "past";

export type Slot = {
  start: string; // "17:00"
  lanesLeft: number;
  status: SlotStatus;
};

export type DayAvailability = {
  date: string;
  closed: boolean;
  slots: Slot[];
};

export type Customer = {
  name: string;
  phone: string; // 10 digits, no +91
  email: string;
  blueName?: string;
  redName?: string;
};

export type HoldRequest = {
  packageId: string;
  date: string;
  start: string;
  customer: Customer;
  consent: true;
};

export type HoldResponse = {
  bookingId: string;
  /** ISO timestamp; the lane is released if unpaid by then. */
  holdExpiresAt: string;
  /** In paise (Razorpay's unit). */
  amount: number;
  currency: "INR";
  payment: { provider: "mock" | "razorpay"; orderId: string; keyId?: string };
};

export type ConfirmRequest = {
  bookingId: string;
  payment: { orderId: string; paymentId: string; signature: string };
};

export type Booking = {
  id: string;
  /** Short human code printed on the Range Pass, e.g. "TRX-4K7Q". */
  code: string;
  status: "confirmed";
  packageId: string;
  date: string;
  start: string;
  end: string;
  people: 1 | 2;
  customer: Customer;
  /** In rupees, as paid. */
  amount: number;
};

export type BookingErrorCode =
  | "slot_full" // the lane went while choosing / holding
  | "hold_expired" // paid (or tried to) after the 10-minute hold
  | "refunded" // paid after the hold and the lane was gone: payment refunded
  | "payment_failed" // signature / amount mismatch, gateway refused
  | "too_many" // too many active holds from one visitor
  | "closed" // online booking switched off, or payments not configured
  | "invalid" // bad request
  | "network"; // couldn't reach the server

export class BookingError extends Error {
  constructor(
    public code: BookingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

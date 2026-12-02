import { z } from "zod";
import { BOOKING } from "./config";

/** Strip spaces, dashes, a +91 / 91 / 0 prefix: "+91 87701-86261" → "8770186261". */
export function normalisePhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

/** "9876543210" → "+91 98765 43210" (for display). */
export const formatPhone = (digits: string) => `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;

/** The "Your details" step. Same schema validates the request on the server (Phase 8). */
export const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60, "That's a long name. Shorten it a little."),
  phone: z
    .string()
    .transform(normalisePhone)
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number")),
  email: z.email("Enter a valid email address"),
  blueName: z.string().trim().max(24).optional(),
  redName: z.string().trim().max(24).optional(),
  consent: z.literal(true, { error: "Please accept the range rules to continue" }),
});

export type Details = z.infer<typeof detailsSchema>;
export type DetailsInput = z.input<typeof detailsSchema>;

/** What the form holds while typing (consent can be unticked). */
export type FormState = Omit<DetailsInput, "consent"> & { consent: boolean };
export const emptyForm: FormState = { name: "", phone: "", email: "", blueName: "", redName: "", consent: false };

// ------------------------------------------------------------------ API requests

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bad date");
const slotTime = z.string().regex(/^\d{2}:\d{2}$/, "Bad time");

/** POST /api/booking/hold. The customer block reuses the form rules above. */
export const holdRequestSchema = z.object({
  packageId: z.string().min(1).max(40),
  date: isoDate,
  start: slotTime,
  customer: detailsSchema.omit({ consent: true }),
  consent: z.literal(true),
  advance: z
    .number()
    .int()
    .refine((v) => (BOOKING.advanceOptions as readonly number[]).includes(v), "Pick one of the payment options.")
    .optional(),
});

/** POST /api/booking/confirm: what the payment gateway hands back to the browser. */
export const confirmRequestSchema = z.object({
  bookingId: z.string().min(8).max(64),
  payment: z.object({
    orderId: z.string().min(1).max(64),
    paymentId: z.string().min(1).max(64),
    signature: z.string().min(1).max(256),
  }),
});

/** POST /api/owner/collect: the owner took the balance at the counter (or undoes that). */
export const collectRequestSchema = z.object({
  key: z.string().min(1).max(128),
  bookingId: z.string().min(8).max(64),
  /** cash, or online at the counter (UPI / QR / card); null undoes it. */
  method: z.enum(["cash", "online"]).nullable(),
});

/**
 * POST /api/owner/create: a booking the owner adds by hand (walk-in, phone, franchise).
 * Money in rupees. Phone and email are optional (a franchise may have neither).
 */
export const deskBookingSchema = z
  .object({
    key: z.string().min(1).max(128),
    packageId: z.string().min(1).max(40),
    date: isoDate,
    start: slotTime,
    name: z.string().trim().min(2, "Enter a name").max(60, "That's a long name. Shorten it a little."),
    phone: z
      .string()
      .transform(normalisePhone)
      .pipe(z.string().regex(/^([6-9]\d{9})?$/, "Enter a 10-digit Indian mobile number, or leave it empty"))
      .optional()
      .default(""),
    email: z
      .union([z.email("Enter a valid email address, or leave it empty"), z.literal("")])
      .optional()
      .default(""),
    blueName: z.string().trim().max(24).optional(),
    redName: z.string().trim().max(24).optional(),
    note: z.string().trim().max(120, "Keep the note under 120 characters").optional().default(""),
    /** Lanes taken, for `hours` one-hour slots from `start` (e.g. 3 lanes × 3 hours = 1–4 PM). */
    lanes: z.number().int().min(1).max(BOOKING.lanes, `At most ${BOOKING.lanes} lanes`).optional().default(1),
    hours: z.number().int().min(1, "At least 1 hour").max(12).optional().default(1),
    price: z.number().int().min(0, "Price can't be negative").max(1_000_000),
    paid: z.number().int().min(0, "Paid can't be negative"),
    paidVia: z.enum(["cash", "online"]).nullable(),
  })
  .refine((v) => v.paid <= v.price, { message: "Paid can't be more than the price", path: ["paid"] })
  .refine((v) => v.paid > 0 === (v.paidVia !== null), {
    message: "Pick how it was paid (Cash / Online), or set paid to 0",
    path: ["paidVia"],
  });
export type DeskBookingInput = z.input<typeof deskBookingSchema>;

/** POST /api/booking/release */
export const releaseRequestSchema = z.object({ bookingId: z.string().min(8).max(64) });

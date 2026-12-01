import { z } from "zod";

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

/** POST /api/booking/utr: the 12-digit UPI reference ("UPI Ref No." / UTR) of the payment. */
export const utrRequestSchema = z.object({
  bookingId: z.string().min(8).max(64),
  utr: z
    .string()
    .transform((s) => s.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{12}$/, "The UPI reference (UTR) is 12 digits. Find it in your UPI app's payment details.")),
});

/** POST /api/owner/action */
export const ownerActionSchema = z.object({
  key: z.string().min(1).max(128),
  bookingId: z.string().min(8).max(64),
  action: z.enum(["verify", "reject"]),
});

/** POST /api/booking/release */
export const releaseRequestSchema = z.object({ bookingId: z.string().min(8).max(64) });

import "server-only";
import { createHash } from "node:crypto";

/**
 * Server configuration, read from environment variables (see .env.example).
 * Every integration is optional so the site runs locally with zero setup:
 *   no DATABASE_URL  → embedded Postgres (PGlite) in .data/pglite   (local only)
 *   no Razorpay keys → test checkout inside the site                 (local only)
 *   no Google keys   → calendar sync off
 *   no Resend key    → emails written to .data/outbox as HTML files  (local only)
 * "Local only" means `next dev`, or a production build started with BOOKING_LOCAL=1.
 *
 * Demo: a deploy with neither a database nor Razorpay keys (e.g. a first Vercel deploy
 * shown to the client before anything is connected) runs the same way as local, with
 * an in-memory database: dates and times show, the test checkout works, nothing is
 * kept and no email is sent. Adding DATABASE_URL or Razorpay keys ends demo mode by
 * itself; BOOKING_DEMO=0 turns it off explicitly.
 * Read per call (not cached) so tests can change it.
 */
export function env() {
  const e = process.env;
  const devLocal = e.NODE_ENV !== "production" || e.BOOKING_LOCAL === "1";
  const databaseUrl = e.DATABASE_URL || e.NETLIFY_DB_URL || e.NETLIFY_DATABASE_URL || "";
  const hasRazorpay = Boolean(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET);
  const demo = !devLocal && !databaseUrl && !hasRazorpay && e.BOOKING_DEMO !== "0";
  const local = devLocal || demo;

  const razorpay =
    e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET
      ? {
          keyId: e.RAZORPAY_KEY_ID,
          keySecret: e.RAZORPAY_KEY_SECRET,
          webhookSecret: e.RAZORPAY_WEBHOOK_SECRET ?? "",
          apiBase: (e.RAZORPAY_API_BASE ?? "https://api.razorpay.com").replace(/\/$/, ""),
        }
      : null;

  const google =
    e.GOOGLE_SERVICE_ACCOUNT_EMAIL && e.GOOGLE_PRIVATE_KEY && e.GOOGLE_CALENDAR_ID
      ? {
          clientEmail: e.GOOGLE_SERVICE_ACCOUNT_EMAIL,
          // keys pasted into dashboards usually arrive with literal "\n"
          privateKey: e.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
          calendarId: e.GOOGLE_CALENDAR_ID,
          // test seams (a fake Google in the test suite); never set in real deployments
          apiBase: e.GOOGLE_API_BASE ?? "https://www.googleapis.com/calendar/v3",
          tokenUrl: e.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
        }
      : null;

  // Direct UPI (no gateway): a fresh QR per booking, the visitor enters the UTR and the
  // owner verifies against their UPI app. Used when Razorpay isn't configured.
  const upiId = (e.UPI_ID ?? "").trim();
  const upiMc = (e.UPI_MCC ?? "").trim();
  const upi = /^[\w.-]{2,}@[a-z][\w.-]*$/i.test(upiId)
    ? { id: upiId, name: e.UPI_NAME?.trim() || "Trix Arena", mc: /^\d{4}$/.test(upiMc) ? upiMc : undefined }
    : null;

  const resend = e.RESEND_API_KEY
    ? { apiKey: e.RESEND_API_KEY, from: e.EMAIL_FROM || "Trix Arena <bookings@trixarena.in>" }
    : null;

  return {
    local,
    /** Unconfigured deploy: in-memory database, test checkout, emails only logged. */
    demo,
    /** Netlify Database sets NETLIFY_DB_URL (older Neon extension: NETLIFY_DATABASE_URL); anything else sets DATABASE_URL. */
    databaseUrl,
    /** Public origin for links in emails. Vercel / Netlify provide their own. */
    siteUrl: (
      e.SITE_URL ||
      (e.VERCEL_PROJECT_PRODUCTION_URL ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : e.URL) ||
      "http://localhost:3000"
    ).replace(/\/$/, ""),
    razorpay,
    upi,
    /** Test checkout without a gateway: only when neither Razorpay nor UPI is set up, and only locally. */
    mockPayments: !razorpay && !upi && local,
    google,
    resend,
    /** Booking alerts go here (comma-separated). Locally they land in the outbox anyway. */
    ownerEmail: e.OWNER_EMAIL || (local && !resend ? "owner@trixarena.local" : ""),
    /** Salt for hashing visitor IPs (rate limiting without storing IPs). */
    secret: e.BOOKING_SECRET || e.RAZORPAY_KEY_SECRET || "trix-local-secret",
    /**
     * Secret path segment of the owner's page (/owner/<key>), where UPI payments are
     * verified. OWNER_KEY if set; otherwise derived from BOOKING_SECRET; locally "local".
     * No key in production → no owner page.
     */
    ownerKey:
      e.OWNER_KEY?.trim() ||
      (e.BOOKING_SECRET
        ? createHash("sha256").update(`owner|${e.BOOKING_SECRET}`).digest("hex").slice(0, 24)
        : local
          ? "local"
          : ""),
  };
}

export type Env = ReturnType<typeof env>;

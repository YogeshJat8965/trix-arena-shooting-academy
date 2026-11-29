import "server-only";

/**
 * Server configuration, read from environment variables (see .env.example).
 * Every integration is optional so the site runs locally with zero setup:
 *   no DATABASE_URL  → embedded Postgres (PGlite) in .data/pglite   (local only)
 *   no Razorpay keys → test checkout inside the site                 (local only)
 *   no Google keys   → calendar sync off
 *   no Resend key    → emails written to .data/outbox as HTML files  (local only)
 * "Local only" means `next dev`, or a production build started with BOOKING_LOCAL=1.
 * Read per call (not cached) so tests can change it.
 */
export function env() {
  const e = process.env;
  const local = e.NODE_ENV !== "production" || e.BOOKING_LOCAL === "1";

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

  const resend = e.RESEND_API_KEY
    ? { apiKey: e.RESEND_API_KEY, from: e.EMAIL_FROM || "Trix Arena <bookings@trixarena.in>" }
    : null;

  return {
    local,
    /** Netlify DB (Neon) sets NETLIFY_DATABASE_URL; anything else sets DATABASE_URL. */
    databaseUrl: e.DATABASE_URL || e.NETLIFY_DATABASE_URL || "",
    /** Public origin for links in emails. Vercel / Netlify provide their own. */
    siteUrl: (
      e.SITE_URL ||
      (e.VERCEL_PROJECT_PRODUCTION_URL ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : e.URL) ||
      "http://localhost:3000"
    ).replace(/\/$/, ""),
    razorpay,
    /** Test checkout without a gateway: only when Razorpay isn't configured, and only locally. */
    mockPayments: !razorpay && local,
    google,
    resend,
    /** Booking alerts go here (comma-separated). Locally they land in the outbox anyway. */
    ownerEmail: e.OWNER_EMAIL || (local && !resend ? "owner@trixarena.local" : ""),
    /** Salt for hashing visitor IPs (rate limiting without storing IPs). */
    secret: e.BOOKING_SECRET || e.RAZORPAY_KEY_SECRET || "trix-local-secret",
  };
}

export type Env = ReturnType<typeof env>;

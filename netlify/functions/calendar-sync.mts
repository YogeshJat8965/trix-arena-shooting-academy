import { createHash } from "node:crypto";

/**
 * Netlify scheduled function: every 30 minutes asks the site to check the owner's Google
 * Calendar (src/app/api/cron/calendar). That's what turns an event the owner moved or
 * deleted into a "booking moved / cancelled" email when nobody is browsing. It only wakes
 * the database when a booking event actually changed (Netlify bills database hours).
 * Runs only on the published production deploy.
 */
const calendarSync = async () => {
  const secret = process.env.BOOKING_SECRET;
  const site = process.env.SITE_URL || process.env.URL;
  if (!secret || !site) return new Response("not configured", { status: 200 });
  const key = createHash("sha256").update(`calendar-sync|${secret}`).digest("hex");
  const res = await fetch(`${site}/api/cron/calendar`, {
    method: "POST",
    headers: { "x-sync-key": key },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) console.error(`[calendar-sync] ${res.status} ${await res.text()}`);
  return new Response(null, { status: 204 });
};

export default calendarSync;

export const config = { schedule: "*/30 * * * *" };

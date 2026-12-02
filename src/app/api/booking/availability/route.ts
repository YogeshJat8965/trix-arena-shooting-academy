import { connection } from "next/server";
import { getAvailability, type Timing } from "@/server/booking/service";
import { respond } from "@/server/http";

/**
 * GET /api/booking/availability → DayAvailability[] for the quick strip (today + 13 days,
 * IST), or ?from=YYYY-MM-DD&days=N (up to 42) for a month in the calendar view, anywhere
 * within the bookable year. Server-Timing says where the time went (database, Google
 * Calendar), visible in the browser's network panel.
 */
export async function GET(req: Request) {
  await connection(); // always live, never prerendered
  const q = new URL(req.url).searchParams;
  const timing: Timing = {};
  const t0 = performance.now();
  const res = await respond(() =>
    getAvailability(new Date(), timing, q.has("from") ? { from: q.get("from"), days: q.get("days") } : undefined),
  );
  timing.total = performance.now() - t0;
  res.headers.set(
    "server-timing",
    Object.entries(timing)
      .map(([k, v]) => `${k};dur=${v.toFixed(0)}`)
      .join(", "),
  );
  return res;
}

import { createDeskBooking } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/**
 * POST /api/owner/create { key, packageId, date, start, name, phone?, email?, note?,
 * price, paid, paidVia } → the new booking (owner page). Needs the login cookie.
 */
export async function POST(req: Request) {
  return respond(async () => createDeskBooking(await readJson(req), readCookie(req, SESSION_COOKIE)));
}

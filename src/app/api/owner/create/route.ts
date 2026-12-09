import { createDeskBooking } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/**
 * POST /api/owner/create { key, requestId?, packageId, packageName?, date, start, lanes,
 * hours, name, email, phone?, note?, price, paid, paidVia } → the new booking (owner
 * page). Emails the customer and the owner. Needs the login cookie.
 */
export async function POST(req: Request) {
  return respond(async () => createDeskBooking(await readJson(req), readCookie(req, SESSION_COOKIE)));
}

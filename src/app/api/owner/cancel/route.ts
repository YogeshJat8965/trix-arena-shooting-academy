import { cancelBooking } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/**
 * POST /api/owner/cancel { key, bookingId, password } → the cancelled booking. Owner only,
 * and the owner's password again. Needs the login cookie.
 */
export async function POST(req: Request) {
  return respond(async () => cancelBooking(await readJson(req), readCookie(req, SESSION_COOKIE)));
}

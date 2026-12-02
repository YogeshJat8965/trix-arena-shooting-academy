import { collectBalance } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/** POST /api/owner/collect { key, bookingId, method: "cash" | "online" | null }. Needs the login cookie. */
export async function POST(req: Request) {
  return respond(async () => collectBalance(await readJson(req), readCookie(req, SESSION_COOKIE)));
}

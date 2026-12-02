import { connection } from "next/server";
import { ownerBookings } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE, assertOwnerSession, sessionCookie } from "@/server/owner-auth";

/**
 * POST /api/owner/bookings { key } → every paid booking, from the database. Needs the
 * login cookie, and renews it. POST (not GET) so the key stays out of URLs and logs.
 */
export async function POST(req: Request) {
  await connection();
  let renew: string | null = null;
  const res = await respond(async () => {
    const body = (await readJson(req)) as { key?: unknown };
    const key = typeof body?.key === "string" ? body.key : "";
    const session = readCookie(req, SESSION_COOKIE);
    renew = await assertOwnerSession(key, session);
    return ownerBookings(key, session);
  });
  // keep the reception device logged in while the page is in use
  if (renew && res.ok) res.headers.append("set-cookie", sessionCookie(renew));
  return res;
}

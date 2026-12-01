import { connection } from "next/server";
import { ownerBookings } from "@/server/booking/service";
import { readJson, respond } from "@/server/http";

/**
 * POST /api/owner/bookings { key } → the owner's UPI list. POST (not GET) so the key
 * stays out of URLs and logs.
 */
export async function POST(req: Request) {
  await connection();
  return respond(async () => {
    const body = (await readJson(req)) as { key?: unknown };
    return ownerBookings(typeof body?.key === "string" ? body.key : "");
  });
}

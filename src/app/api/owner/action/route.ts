import { ownerAction } from "@/server/booking/service";
import { readJson, respond } from "@/server/http";

/** POST /api/owner/action { key, bookingId, action: "verify" | "reject" }. */
export async function POST(req: Request) {
  return respond(async () => ownerAction(await readJson(req)));
}

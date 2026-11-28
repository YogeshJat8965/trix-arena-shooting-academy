import { holdBooking } from "@/server/booking/service";
import { clientIp, readJson, respond } from "@/server/http";

/** POST /api/booking/hold: HoldRequest → HoldResponse (lane held for 10 minutes). */
export async function POST(req: Request) {
  return respond(async () => holdBooking(await readJson(req), { ip: clientIp(req) }));
}

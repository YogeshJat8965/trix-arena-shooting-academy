import { submitUtr } from "@/server/booking/service";
import { readJson, respond } from "@/server/http";

/** POST /api/booking/utr: UtrRequest (direct UPI, the visitor's UPI reference) → Booking (pending). */
export async function POST(req: Request) {
  return respond(async () => submitUtr(await readJson(req)));
}

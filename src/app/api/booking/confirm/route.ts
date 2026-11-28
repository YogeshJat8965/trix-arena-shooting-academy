import { confirmBooking } from "@/server/booking/service";
import { readJson, respond } from "@/server/http";

/** POST /api/booking/confirm: ConfirmRequest (gateway's signed result) → Booking. */
export async function POST(req: Request) {
  return respond(async () => confirmBooking(await readJson(req)));
}

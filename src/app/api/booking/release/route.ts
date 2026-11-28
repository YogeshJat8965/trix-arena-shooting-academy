import { releaseBooking } from "@/server/booking/service";
import { readJson, respond } from "@/server/http";

/** POST /api/booking/release: { bookingId } → frees a held lane early. */
export async function POST(req: Request) {
  return respond(async () => releaseBooking(await readJson(req)));
}

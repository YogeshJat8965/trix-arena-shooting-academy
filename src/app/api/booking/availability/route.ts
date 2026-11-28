import { connection } from "next/server";
import { getAvailability } from "@/server/booking/service";
import { respond } from "@/server/http";

/** GET /api/booking/availability → DayAvailability[] for today + 13 days (IST). */
export async function GET() {
  await connection(); // always live, never prerendered
  return respond(() => getAvailability());
}

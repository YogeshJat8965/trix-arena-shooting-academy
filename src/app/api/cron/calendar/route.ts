import { syncCalendar } from "@/server/booking/service";
import { respond } from "@/server/http";

/** POST /api/cron/calendar, called by the scheduled function with its key. */
export async function POST(request: Request) {
  return respond(() => syncCalendar(request.headers.get("x-sync-key") ?? ""));
}

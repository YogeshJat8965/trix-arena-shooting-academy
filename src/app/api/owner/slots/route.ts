import { connection } from "next/server";
import { ownerSlots } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/** POST /api/owner/slots { key, date } → lanes left in every slot that day (owner page). Needs the login cookie. */
export async function POST(req: Request) {
  await connection();
  return respond(async () => {
    const b = (await readJson(req)) as { key?: unknown; date?: unknown };
    return ownerSlots(
      typeof b?.key === "string" ? b.key : "",
      readCookie(req, SESSION_COOKIE),
      typeof b?.date === "string" ? b.date : "",
    );
  });
}

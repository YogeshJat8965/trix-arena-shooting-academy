import { connection } from "next/server";
import { BookingError } from "@/lib/booking/types";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE, staffAdd, staffInvite, staffList, staffRemove } from "@/server/owner-auth";

/**
 * POST /api/owner/staff { key, action, … } (owner only)
 *   list · add { name } → invite link · invite { id } → new link · remove { id }
 */
export async function POST(req: Request) {
  await connection();
  return respond(async () => {
    const b = ((await readJson(req)) ?? {}) as { key?: unknown; action?: unknown; name?: unknown; id?: unknown };
    const key = typeof b.key === "string" ? b.key : "";
    const session = readCookie(req, SESSION_COOKIE);
    switch (b.action) {
      case "list":
        return staffList(key, session);
      case "add":
        return staffAdd(key, session, b.name);
      case "invite":
        return staffInvite(key, session, b.id);
      case "remove":
        return staffRemove(key, session, b.id);
      default:
        throw new BookingError("invalid", "Bad request.");
    }
  });
}

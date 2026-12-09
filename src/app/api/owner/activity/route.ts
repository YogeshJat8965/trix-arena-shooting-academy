import { connection } from "next/server";
import { ownerActivity } from "@/server/booking/service";
import { readCookie, readJson, respond } from "@/server/http";
import { SESSION_COOKIE } from "@/server/owner-auth";

/**
 * POST /api/owner/activity { key, days: 1 | 7 | 30, actor? } → { entries, summary }.
 * The owner sees everyone (or one person); a receptionist sees their own day.
 */
export async function POST(req: Request) {
  await connection();
  return respond(async () => {
    const b = ((await readJson(req)) ?? {}) as { key?: unknown; days?: unknown; actor?: unknown };
    return ownerActivity(typeof b.key === "string" ? b.key : "", readCookie(req, SESSION_COOKIE), b);
  });
}

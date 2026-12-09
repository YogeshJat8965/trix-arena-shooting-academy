import { connection } from "next/server";
import { BookingError } from "@/lib/booking/types";
import { readCookie, readJson, respond } from "@/server/http";
import {
  SESSION_COOKIE,
  acceptInvite,
  inviteInfo,
  login,
  ownerChange,
  ownerForgot,
  ownerReset,
  ownerStatus,
  sessionCookie as cookie,
} from "@/server/owner-auth";

type Body = {
  key?: unknown;
  action?: unknown;
  who?: unknown;
  password?: unknown;
  current?: unknown;
  token?: unknown;
};

/**
 * POST /api/owner/auth { key, action, … }
 *   status · login { who: "owner" | staff id, password } · logout
 *   forgot · reset { token, password }            (owner, by email)
 *   invite { token } · accept { token, password }  (receptionist, invite link)
 *   change { current, password }                  (anyone logged in, their own)
 * login / reset / accept / change set the session cookie; logout clears it.
 */
export async function POST(req: Request) {
  await connection();
  let setCookie: string | null = null;
  const res = await respond(async () => {
    const b = ((await readJson(req)) ?? {}) as Body;
    const key = typeof b.key === "string" ? b.key : "";
    const session = readCookie(req, SESSION_COOKIE);
    switch (b.action) {
      case "status": {
        const { renew, ...status } = await ownerStatus(key, session);
        if (renew) setCookie = cookie(renew);
        return status;
      }
      case "login": {
        const r = await login(key, b.who ?? "owner", b.password);
        setCookie = cookie(r.session);
        return { ok: true, name: r.name };
      }
      case "invite":
        return inviteInfo(key, b.token);
      case "accept": {
        const r = await acceptInvite(key, b.token, b.password);
        setCookie = cookie(r.session);
        return { ok: true, name: r.name };
      }
      case "logout":
        setCookie = cookie("");
        return { ok: true };
      case "forgot":
        return ownerForgot(key);
      case "reset": {
        const r = await ownerReset(key, b.token, b.password);
        setCookie = cookie(r.session);
        return { ok: true };
      }
      case "change": {
        const r = await ownerChange(key, session, b.current, b.password);
        setCookie = cookie(r.session);
        return { ok: true };
      }
      default:
        throw new BookingError("invalid", "Bad request.");
    }
  });
  if (setCookie && res.ok) res.headers.append("set-cookie", setCookie);
  return res;
}

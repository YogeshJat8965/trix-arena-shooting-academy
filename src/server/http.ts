import "server-only";
import { BookingError, type BookingErrorCode } from "@/lib/booking/types";

const STATUS: Record<BookingErrorCode, number> = {
  slot_full: 409,
  refunded: 409,
  hold_expired: 410,
  payment_failed: 402,
  too_many: 429,
  closed: 503,
  invalid: 400,
  unauthorized: 401,
  network: 502,
};

const NO_STORE = { "cache-control": "no-store" };

/**
 * A coarse, secret-free label for an unexpected failure, returned with the 500 so a
 * misconfigured deploy can be diagnosed from the browser (details stay in the logs).
 */
function classify(err: unknown): string {
  const e = err as { message?: string; code?: string; cause?: { code?: string; message?: string } };
  const msg = `${e?.message ?? ""} ${e?.cause?.message ?? ""}`;
  const code = e?.code ?? e?.cause?.code ?? "";
  if (msg.includes("DATABASE_URL is not set")) return "db-not-configured";
  if (code === "42P01" || /relation .* does not exist/.test(msg)) return "db-tables-missing";
  if (code === "28P01" || /password authentication/.test(msg)) return "db-auth-failed";
  if (["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "ECONNRESET"].includes(code) || /connect|timeout/i.test(msg))
    return "db-unreachable";
  return "unexpected";
}

/** Runs a handler; BookingErrors become { error: { code, message } } for the UI. */
export async function respond(fn: () => Promise<unknown>) {
  try {
    return Response.json((await fn()) ?? { ok: true }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof BookingError)
      return Response.json(
        { error: { code: err.code, message: err.message } },
        { status: STATUS[err.code], headers: NO_STORE },
      );
    const reason = classify(err);
    console.error(`[booking api] ${reason}`, err);
    return Response.json(
      { error: { code: "network", message: "Something went wrong on our side. Try again in a moment.", reason } },
      { status: 500, headers: NO_STORE },
    );
  }
}

/**
 * JSON body of a same-site POST. Requiring application/json means a form on another
 * site can't post here (that would need a CORS preflight, which we don't answer).
 */
export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new BookingError("invalid", "Bad request.");
  try {
    return await req.json();
  } catch {
    throw new BookingError("invalid", "Bad request.");
  }
}

/** Visitor IP, for rate limits only (hashed before storing). */
export function clientIp(req: Request) {
  const h = req.headers;
  return (
    h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null
  );
}

/** One cookie from the request (route handlers). */
export function readCookie(req: Request, name: string) {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return "";
}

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
  network: 502,
};

const NO_STORE = { "cache-control": "no-store" };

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
    console.error("[booking api]", err);
    return Response.json(
      { error: { code: "network", message: "Something went wrong on our side. Try again in a moment." } },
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

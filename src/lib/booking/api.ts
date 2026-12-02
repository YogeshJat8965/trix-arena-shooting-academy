import {
  BookingError,
  type Booking,
  type BookingErrorCode,
  type ConfirmRequest,
  type DayAvailability,
  type HoldRequest,
  type HoldResponse,
} from "./types";

/** What the booking UI talks to: the routes in src/app/api/booking. */
export interface BookingApi {
  /** Today + the next 13 days by the server's clock; or `days` days from `from` (a month view). */
  availability(range?: { from: string; days: number }): Promise<DayAvailability[]>;
  hold(req: HoldRequest): Promise<HoldResponse>;
  confirm(req: ConfirmRequest): Promise<Booking>;
  release(bookingId: string): Promise<void>;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      keepalive: path.endsWith("/release"), // survives the drawer closing / page leaving
    });
  } catch {
    throw new BookingError("network", "Couldn't reach the booking server. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => null)) as { error?: { code: BookingErrorCode; message: string } } | null;
  if (!res.ok || !data)
    throw new BookingError(data?.error?.code ?? "network", data?.error?.message ?? "Something went wrong. Try again.");
  return data as T;
}

export const bookingApi: BookingApi = {
  availability: (range) =>
    call(range ? `/api/booking/availability?from=${range.from}&days=${range.days}` : "/api/booking/availability"),
  hold: (req) => call("/api/booking/hold", req),
  confirm: (req) => call("/api/booking/confirm", req),
  release: async (bookingId) => {
    await call("/api/booking/release", { bookingId }).catch(() => undefined); // best effort: holds expire anyway
  },
};

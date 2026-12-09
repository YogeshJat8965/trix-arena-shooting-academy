import { describe, expect, it } from "vitest";
import { BOOKING_ID_KEY, parseCalendar, type CalendarEvent } from "@/lib/booking/calendar-rules";
import { BOOKING } from "@/lib/booking/config";

const L = BOOKING.lanes;

const timed = (id: string, summary: string, from: string, to: string, extra: Partial<CalendarEvent> = {}) => ({
  id,
  summary,
  status: "confirmed" as const,
  start: { dateTime: from },
  end: { dateTime: to },
  ...extra,
});

describe("owner's calendar rules", () => {
  it("a timed event takes 1 lane; BLOCK takes all; all-day closes the day", () => {
    const { state } = parseCalendar([
      timed("a", "Sharma family (phone)", "2026-12-02T15:00:00+05:30", "2026-12-02T16:00:00+05:30"),
      timed("b", "BLOCK: school group", "2026-12-02T17:00:00+05:30", "2026-12-02T19:00:00+05:30"),
      timed("c", "Lane maintenance — blocked", "2026-12-03T12:00:00+05:30", "2026-12-03T13:00:00+05:30"),
      // times given in UTC still land on the IST clock
      timed("d", "Walk-in", "2026-12-04T08:30:00Z", "2026-12-04T09:30:00Z"),
      { id: "e", summary: "Closed: Diwali", start: { date: "2026-12-05" }, end: { date: "2026-12-07" } },
      { ...timed("f", "Deleted entry", "2026-12-02T12:00:00+05:30", "2026-12-02T13:00:00+05:30"), status: "cancelled" },
    ]);
    expect(state.blocks["2026-12-02"]).toEqual([
      { start: "15:00", end: "16:00", lanes: 1 },
      { start: "17:00", end: "19:00", lanes: L },
    ]);
    expect(state.blocks["2026-12-03"]).toEqual([{ start: "12:00", end: "13:00", lanes: L }]);
    expect(state.blocks["2026-12-04"]).toEqual([{ start: "14:00", end: "15:00", lanes: 1 }]);
    expect(state.closedDays).toEqual(["2026-12-05", "2026-12-06"]);
  });

  it("booking events are tracked (moves, deletions), not counted as blocks", () => {
    const { state, bookings } = parseCalendar([
      timed("ev1", "Couple Date · TRX-AB12", "2026-12-04T18:00:00+05:30", "2026-12-04T19:00:00+05:30", {
        extendedProperties: { private: { [BOOKING_ID_KEY]: "bk-1" } },
      }),
      {
        ...timed("ev2", "Solo · TRX-CD34", "2026-12-02T12:00:00+05:30", "2026-12-02T13:00:00+05:30"),
        status: "cancelled",
        extendedProperties: { private: { [BOOKING_ID_KEY]: "bk-2" } },
      },
    ]);
    expect(state.blocks).toEqual({});
    expect(bookings).toEqual([
      { bookingId: "bk-1", eventId: "ev1", cancelled: false, date: "2026-12-04", start: "18:00", end: "19:00" },
      { bookingId: "bk-2", eventId: "ev2", cancelled: true },
    ]);
  });
});

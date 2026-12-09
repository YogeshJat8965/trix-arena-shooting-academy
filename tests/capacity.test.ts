import { describe, expect, it } from "vitest";
import { dayAvailability, lanesTaken } from "@/lib/booking/capacity";
import { BOOKING } from "@/lib/booking/config";

const L = BOOKING.lanes;
const at = (start: string, n: number) => Array.from({ length: n }, () => ({ start, end: `${start.slice(0, 2)}:59` }));

const NOON = new Date("2026-12-01T06:30:00Z"); // 2026-12-01 12:00 IST

describe("lanes", () => {
  it("counts bookings and calendar entries that overlap the slot", () => {
    const bookings = [
      { start: "15:00", end: "16:00" },
      { start: "15:00", end: "16:00" },
      { start: "16:00", end: "17:00" }, // touches, doesn't overlap
    ];
    const blocks = [{ start: "14:30", end: "15:30", lanes: 1 }];
    expect(lanesTaken("15:00", bookings, blocks)).toBe(3);
    expect(lanesTaken("14:00", bookings, blocks)).toBe(1);
  });

  it("builds a day: past slots, few/full, BLOCKs and closed days", () => {
    const day = dayAvailability(
      "2026-12-01",
      NOON,
      at("14:00", L - 1), // all but one lane taken at 2 PM
      { closedDays: [], blocks: { "2026-12-01": [{ start: "18:00", end: "20:00", lanes: L }] } },
    );
    const by = Object.fromEntries(day.slots.map((s) => [s.start, s]));
    expect(by["12:00"].status).toBe("past");
    expect(by["13:00"]).toMatchObject({ status: "open", lanesLeft: L });
    expect(by["14:00"]).toMatchObject({ status: "few", lanesLeft: 1 });
    expect(by["18:00"].status).toBe("full");
    expect(by["19:00"].status).toBe("full");
    expect(by["20:00"].status).toBe("open");

    const closed = dayAvailability("2026-12-02", NOON, [], { closedDays: ["2026-12-02"], blocks: {} });
    expect(closed.closed).toBe(true);
    expect(closed.slots.every((s) => s.status === "past")).toBe(true);
  });
});

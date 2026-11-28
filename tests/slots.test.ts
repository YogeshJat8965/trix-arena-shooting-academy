import { describe, expect, it } from "vitest";
import { utcStamp } from "@/lib/booking/links";
import { addDays, bookingDays, isBookable, istNow, slotEnd, slotStarts, timeLabel } from "@/lib/booking/slots";

// 2026-12-01 12:00 IST
const NOON = new Date("2026-12-01T06:30:00Z");

describe("slot maths (IST)", () => {
  it("reads the range's clock regardless of the server's time zone", () => {
    expect(istNow(new Date("2026-11-30T19:00:00Z"))).toMatchObject({ date: "2026-12-01", minutes: 30 }); // 00:30 IST
    expect(istNow(NOON)).toMatchObject({ date: "2026-12-01", minutes: 720, weekday: 2 });
  });

  it("lists 9 one-hour slots, 12 noon to 8 PM", () => {
    expect(slotStarts()).toEqual(["12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"]);
    expect(slotEnd("20:00")).toBe("21:00");
  });

  it("offers today + 13 days, across month and year ends", () => {
    const days = bookingDays(new Date("2026-12-25T06:30:00Z"));
    expect(days).toHaveLength(14);
    expect(days[0]).toBe("2026-12-25");
    expect(days[13]).toBe("2027-01-07");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("closes a slot 30 minutes before it starts", () => {
    expect(isBookable("2026-12-01", "12:00", NOON)).toBe(false);
    expect(isBookable("2026-12-01", "13:00", NOON)).toBe(true); // 60 min ahead
    expect(isBookable("2026-12-01", "13:00", new Date("2026-12-01T07:01:00Z"))).toBe(false); // 12:31
    expect(isBookable("2026-11-30", "20:00", NOON)).toBe(false);
    expect(isBookable("2026-12-02", "12:00", NOON)).toBe(true);
  });

  it("labels times the way people say them", () => {
    expect(timeLabel("12:00")).toBe("12 noon");
    expect(timeLabel("12:00", true)).toBe("12 PM");
    expect(timeLabel("17:00")).toBe("5 PM");
    expect(timeLabel("15:30")).toBe("3:30 PM");
  });

  it("converts IST slots to UTC for calendar links", () => {
    expect(utcStamp("2026-12-01", "12:00")).toBe("20261201T063000Z");
    expect(utcStamp("2026-12-01", "03:00")).toBe("20261130T213000Z");
  });
});

describe("calendar file", async () => {
  const { bookingIcs } = await import("@/server/email/ics");
  it("folds long lines at 75 bytes without splitting characters", () => {
    const ics = bookingIcs({
      id: "id-1",
      code: "TRX-AB12",
      date: "2026-12-03",
      start: "15:00",
      end: "16:00",
      title: "Trix Arena · Couple Date",
      description:
        "Booking TRX-AB12 · Couple Date · Rahul vs Priya. Arrive 10 minutes early for the safety briefing. ₹3,200 paid.",
    });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, "")).toContain(
      "Rahul vs Priya. Arrive 10 minutes early for the safety briefing. ₹3\\,200 paid.",
    );
    expect(ics).toContain("DTSTART:20261203T093000Z");
  });
});

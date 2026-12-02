import { SITE } from "@/content/site";

/** IST "YYYY-MM-DD" + "HH:MM" → UTC basic format ("20261128T063000Z") for calendar links / ICS. */
export function utcStamp(date: string, hhmm: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, h, mi) - 330 * 60_000); // IST = UTC+5:30
  return t
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Google Calendar "add event" link for a booked slot. */
export function googleCalendarHref(b: { date: string; start: string; end: string; code: string; title: string }) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `Trix Arena · ${b.title}`,
    dates: `${utcStamp(b.date, b.start)}/${utcStamp(b.date, b.end)}`,
    details: `Booking ${b.code}. Arrive 10 minutes early for the safety briefing.\nDirections: ${SITE.mapsUrl}`,
    location: `${SITE.name}, ${SITE.address}`,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

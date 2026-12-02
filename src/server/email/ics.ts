import { SITE } from "@/content/site";
import { utcStamp } from "@/lib/booking/links";

/** iCalendar escaping (RFC 5545 §3.3.11) and line folding (§3.1). */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
function fold(line: string) {
  // lines are limited to 75 octets; never split a multi-byte character
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** A one-event .ics the customer can open to add the session to any calendar app. */
export function bookingIcs(b: {
  id: string;
  code: string;
  date: string;
  start: string;
  end: string;
  title: string;
  description: string;
}) {
  const now = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Trix Arena//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${b.id}@trixarena`,
    `DTSTAMP:${now}`,
    `DTSTART:${utcStamp(b.date, b.start)}`,
    `DTEND:${utcStamp(b.date, b.end)}`,
    `SUMMARY:${esc(b.title)}`,
    `DESCRIPTION:${esc(b.description)}`,
    `LOCATION:${esc(`${SITE.name}, ${SITE.address}`)}`,
    `URL:${SITE.mapsUrl}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Trix Arena in 2 hours",
    "TRIGGER:-PT2H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");
}

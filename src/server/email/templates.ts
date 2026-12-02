import { PACKAGES, formatINR, totalPellets, type Package } from "@/content/packages";
import { SITE } from "@/content/site";
import { mapsHref, telHref, whatsappHref } from "@/lib/contact";
import { googleCalendarHref } from "@/lib/booking/links";
import { formatPhone } from "@/lib/booking/schema";
import { dateLabel, timeLabel } from "@/lib/booking/slots";
import type { BookingRow } from "../db/schema";
import { duePaise } from "../booking/money";
import { bookingIcs } from "./ics";
import type { Email } from "./send";

/**
 * Booking emails. Table layout + inline styles (what email clients understand), light
 * "paper" body so Gmail's dark mode doesn't mangle it, the Range Pass as the centrepiece.
 */

const C = {
  ink: "#111113",
  paper: "#efe9dc",
  paper2: "#e4dccb",
  paperInk: "#1a1a1c",
  mute: "#5c5a55",
  red: "#dc3128",
  redDeep: "#b42318",
  blueDeep: "#0a6a93",
  line: "#cfc6b3",
};
const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace";
const DISPLAY = "'Arial Narrow','Helvetica Neue',Arial,sans-serif";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Everything the templates say about a booking, worked out once. */
export function bookingView(b: BookingRow, siteUrl: string, testMode: boolean) {
  const pkg = PACKAGES.find((p) => p.id === b.packageId) as Package;
  const advance = b.total > b.amount;
  const due = duePaise(b);
  const duo = pkg.format === "duo";
  const blue = b.blueName || b.name.split(" ")[0];
  const red = b.redName || "Player Red";
  const d = dateLabel(b.date);
  const time = `${timeLabel(b.start)} – ${timeLabel(b.end)}`;
  return {
    b,
    pkg,
    duo,
    blue,
    red,
    players: duo ? `${blue} vs ${red}` : b.name,
    whenLong: `${d.long}, ${time}`,
    whenShort: `${d.short}, ${timeLabel(b.start)}`,
    time,
    /** Paid online (full price or the advance). */
    amount: formatINR(b.amount / 100),
    /** Paid an advance; the rest at the counter. */
    advance,
    total: formatINR(b.total / 100),
    /** Paise still due at the counter (0 once the owner has recorded it). */
    due,
    dueText: formatINR(due / 100),
    /** The counter part of an advance booking, paid or not. */
    balanceText: formatINR((b.total - b.amount) / 100),
    loadout: `${pkg.loadout.length} guns · ${totalPellets(pkg)} pellets`,
    calendarUrl: googleCalendarHref({ ...b, title: pkg.name }),
    logo: `${siteUrl}/apple-icon.png`,
    bookUrl: `${siteUrl}/book`,
    test: testMode,
  };
}
export type BookingView = ReturnType<typeof bookingView>;

// ------------------------------------------------------------------ building blocks

function layout(v: Pick<BookingView, "test" | "logo">, preheader: string, body: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Trix Arena</title></head>
<body style="margin:0;padding:0;background:${C.paper2};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper2};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
${
  v.test
    ? `<tr><td style="background:#24c5f9;color:${C.ink};font:700 11px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;padding:9px 16px;text-align:center;">Test booking · no real money</td></tr>`
    : ""
}
<tr><td style="background:${C.ink};padding:18px 24px;">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="padding-right:12px;"><img src="${v.logo}" width="44" height="44" alt="Trix Arena" style="display:block;border:0;border-radius:8px;"></td>
    <td style="font:700 15px/1.2 ${SANS};letter-spacing:3px;color:#ece8e1;text-transform:uppercase;">Trix Arena<br>
      <span style="font:600 10px/1.6 ${MONO};letter-spacing:2px;color:#fb4a40;">Shooting Academy · Dhanori</span></td>
  </tr></table>
</td></tr>
${body}
<tr><td style="background:${C.ink};padding:18px 24px;font:12px/1.6 ${SANS};color:#9a9aa3;">
  ${esc(SITE.name)} · <a href="${mapsHref}" style="color:#ece8e1;">${esc(SITE.address)}</a><br>${esc(SITE.hours.label)}, ${esc(SITE.hours.days.toLowerCase())} ·
  <a href="${telHref()}" style="color:#ece8e1;text-decoration:none;">${esc(SITE.phone.primary)}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}

const row = (k: string, v: string) =>
  `<tr><td style="padding:7px 0;border-bottom:1px solid ${C.line};font:600 10px/1.4 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.mute};width:96px;vertical-align:top;">${k}</td>
<td style="padding:7px 0;border-bottom:1px solid ${C.line};font:14px/1.45 ${MONO};color:${C.paperInk};">${v}</td></tr>`;

const button = (href: string, label: string, primary: boolean) =>
  `<a href="${href}" style="display:inline-block;padding:13px 20px;margin:0 8px 8px 0;font:700 12px/1 ${SANS};letter-spacing:1.5px;text-transform:uppercase;text-decoration:none;${
    primary ? `background:${C.red};color:#ffffff;` : `border:1px solid ${C.paperInk};color:${C.paperInk};`
  }">${label}</a>`;

function playersHtml(v: BookingView) {
  const big = `font:800 30px/1 ${DISPLAY};text-transform:uppercase;letter-spacing:0.5px;`;
  return v.duo
    ? `<div style="${big}"><span style="color:${C.blueDeep};">${esc(v.blue)}</span> <span style="color:${C.mute};font-size:22px;">vs</span> <span style="color:${C.redDeep};">${esc(v.red)}</span></div>`
    : `<div style="${big}color:${C.paperInk};">${esc(v.b.name)}</div>`;
}

// ------------------------------------------------------------------ customer: confirmed

export function confirmationEmail(v: BookingView): Email {
  const { b, pkg } = v;
  const body = `
<tr><td style="background:${C.paper};padding:28px 24px 8px;">
  <div style="font:800 34px/1 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">Lane booked.</div>
  <p style="margin:10px 0 0;font:15px/1.55 ${SANS};color:${C.mute};">Your Range Pass is below. Show the code at the counter and arrive 10 minutes early for the safety briefing.</p>
</td></tr>
<tr><td style="background:${C.paper};padding:16px 24px 8px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};background:#f6f1e7;">
    <tr><td style="padding:20px 20px 6px;">
      <div style="font:700 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.redDeep};">${esc(pkg.name)}</div>
      <div style="margin-top:8px;">${playersHtml(v)}</div>
    </td></tr>
    <tr><td style="padding:10px 20px 4px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("When", `<strong>${esc(dateLabel(b.date).long)}</strong><br>${esc(v.time)}`)}
        ${row("Loadout", esc(v.loadout))}
        ${
          v.advance
            ? `${row("Paid", `${esc(v.amount)} advance`)}${row("At counter", `<strong style="color:${C.redDeep};">${esc(v.balanceText)}</strong> <span style="color:${C.mute};font-size:12px;">cash / UPI / card</span>`)}`
            : row("Paid", esc(v.amount))
        }
        ${row("Where", `<a href="${mapsHref}" style="color:${C.paperInk};">${esc(SITE.area)}</a>`)}
      </table>
    </td></tr>
    <tr><td style="padding:14px 20px 20px;border-top:2px dashed ${C.line};">
      <div style="font:600 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.mute};">Booking code</div>
      <div style="margin-top:6px;font:700 28px/1 ${MONO};letter-spacing:4px;color:${C.paperInk};">${esc(b.code)}</div>
    </td></tr>
  </table>
</td></tr>
<tr><td style="background:${C.paper};padding:16px 24px 4px;">
  ${button(v.calendarUrl, "Add to Google Calendar", true)}${button(mapsHref, "Directions", false)}
</td></tr>
<tr><td style="background:${C.paper};padding:8px 24px 28px;font:14px/1.6 ${SANS};color:${C.mute};">
  Need to move your slot? Call or <a href="${whatsappHref(`Hi Trix Arena, about my booking ${b.code}`)}" style="color:${C.paperInk};">WhatsApp us</a> at least 24 hours before. ${
    v.advance ? "The advance is non-refundable." : "Online bookings can't be cancelled."
  }<br>
  A calendar file (.ics) is attached if you use Apple or Outlook calendar.
</td></tr>`;

  const description = `Booking ${b.code} · ${pkg.name} · ${v.players}. Arrive 10 minutes early for the safety briefing. ${SITE.phone.primary}`;
  return {
    to: b.email,
    subject: `${v.test ? "[TEST] " : ""}Lane booked: ${pkg.name}, ${v.whenShort} · ${b.code}`,
    html: layout(
      v,
      `${pkg.name} · ${v.whenLong} · ${b.code}${v.advance ? ` · ${v.balanceText} at the counter` : ""}`,
      body,
    ),
    text: [
      `Lane booked. ${v.test ? "(TEST booking, no real money)" : ""}`,
      ``,
      `${pkg.name}: ${v.players}`,
      `When: ${v.whenLong}`,
      `Loadout: ${v.loadout}`,
      v.advance ? `Paid: ${v.amount} advance` : `Paid: ${v.amount}`,
      ...(v.advance ? [`To pay at the counter: ${v.balanceText} (cash / UPI / card)`] : []),
      `Where: ${SITE.name}, ${SITE.address} (${mapsHref})`,
      `Booking code: ${b.code}`,
      ``,
      `Arrive 10 minutes early for the safety briefing.`,
      `Add to Google Calendar: ${v.calendarUrl}`,
      `Directions: ${mapsHref}`,
      `To move your slot, call or WhatsApp ${SITE.phone.primary} at least 24 hours before.${
        v.advance ? " The advance is non-refundable." : ""
      }`,
    ].join("\n"),
    replyTo: SITE.email,
    attachments: [
      {
        filename: `trix-arena-${b.code}.ics`,
        contentType: "text/calendar; charset=utf-8; method=PUBLISH",
        content: bookingIcs({
          id: b.id,
          code: b.code,
          date: b.date,
          start: b.start,
          end: b.end,
          title: `Trix Arena · ${pkg.name}`,
          description,
        }),
      },
    ],
  };
}

// ------------------------------------------------------------------ customer: refunded

export function refundEmail(v: BookingView, refunded: boolean): Email {
  const { b, pkg } = v;
  const line = refunded
    ? `We've started a full refund of <strong>${esc(v.amount)}</strong> to the account you paid from. Banks usually show it within 5–7 working days.`
    : `The range will refund your <strong>${esc(v.amount)}</strong> in full. Banks usually show it within 5–7 working days.`;
  const body = `
<tr><td style="background:${C.paper};padding:28px 24px;">
  <div style="font:800 30px/1.05 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">That lane filled up. Your money is on its way back.</div>
  <p style="margin:14px 0 0;font:15px/1.6 ${SANS};color:${C.mute};">Your payment for <strong>${esc(pkg.name)}</strong> on ${esc(v.whenLong)} came through after the 10-minute hold ended, and the last lane had already gone. ${line}</p>
  <p style="margin:14px 0 18px;font:15px/1.6 ${SANS};color:${C.mute};">Sorry about that. Pick another time and it's yours:</p>
  ${button(v.bookUrl, "Book another time", true)}${button(whatsappHref(`Hi Trix Arena, about my refund for ${b.code}`), "WhatsApp us", false)}
</td></tr>`;
  return {
    to: b.email,
    subject: `${v.test ? "[TEST] " : ""}Your payment is being refunded · Trix Arena ${b.code}`,
    html: layout(v, `Full refund of ${v.amount} for ${b.code}`, body),
    text: `That lane filled up while your payment was going through (${pkg.name}, ${v.whenLong}). ${
      refunded ? "A full refund has started" : "The range will refund you in full"
    } (${v.amount}); banks usually take 5–7 working days. Book another time: ${v.bookUrl}`,
    replyTo: SITE.email,
  };
}

// ------------------------------------------------------------------ owner alerts

// ------------------------------------------------------------------ WhatsApp, one tap from the owner's email

/** The confirmation the owner sends the customer on WhatsApp (their chat opens with it typed). */
export function customerWhatsappText(v: BookingView) {
  const { b, pkg } = v;
  return [
    `Hi ${b.name.split(" ")[0]}, your Trix Arena booking is confirmed ✅`,
    ``,
    `🎯 ${pkg.name}${v.duo ? ` · ${v.players}` : ""}`,
    `📅 ${v.whenLong}`,
    `🎟️ Booking code: ${b.code}`,
    v.advance ? `💰 Paid ${v.amount} online · ${v.balanceText} to pay at the counter` : `💰 Paid ${v.amount} online`,
    ``,
    `Please arrive 10 minutes early for the safety briefing.`,
    `📍 ${mapsHref}`,
    ``,
    `See you at the range! – Trix Arena`,
  ].join("\n");
}

/** The same booking as a short note for the owner's team group. */
export function groupWhatsappText(v: BookingView) {
  const { b, pkg } = v;
  return [
    `🎯 New booking · ${b.code}`,
    `${pkg.name}${v.duo ? ` (${v.players})` : ""}`,
    `📅 ${v.whenLong}`,
    `👤 ${b.name} · ${formatPhone(b.phone)}`,
    v.advance
      ? `💰 ${v.amount} paid online · DUE ${v.balanceText} at the counter`
      : `💰 ${v.amount} paid online (full)`,
  ].join("\n");
}

/** wa.me links: a number opens that chat; no number opens WhatsApp's "send to…" list (pick the group). */
const waTo = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
const waButton = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;padding:13px 18px;margin:0 8px 8px 0;font:700 12px/1 ${SANS};letter-spacing:1.2px;text-transform:uppercase;text-decoration:none;background:#25d366;color:#0b1f12;">${label}</a>`;

export function ownerAlertEmail(v: BookingView, to: string[], inCalendar: boolean): Email {
  const { b, pkg } = v;
  const phone = formatPhone(b.phone);
  const toCustomer = waTo(b.phone, customerWhatsappText(v));
  const toGroup = waShare(groupWhatsappText(v));
  const body = `
<tr><td style="background:${C.paper};padding:24px;">
  <div style="font:700 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.redDeep};">New online booking</div>
  <div style="margin-top:8px;font:800 28px/1.05 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">${esc(v.whenShort)} · ${esc(pkg.name)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;">
    ${row("Code", `<strong>${esc(b.code)}</strong>`)}
    ${row("When", esc(v.whenLong))}
    ${row("Package", `${esc(pkg.name)} (${pkg.people} ${pkg.people > 1 ? "people" : "person"})`)}
    ${row(v.duo ? "Players" : "Shooter", esc(v.players))}
    ${row("Name", esc(b.name))}
    ${row("Phone", `<a href="tel:+91${b.phone}" style="color:${C.paperInk};">${esc(phone)}</a> · <a href="https://wa.me/91${b.phone}" style="color:${C.paperInk};">WhatsApp</a>`)}
    ${row("Email", `<a href="mailto:${esc(b.email)}" style="color:${C.paperInk};">${esc(b.email)}</a>`)}
    ${row("Paid", `${esc(v.amount)}${v.advance ? " advance" : ""} <span style="color:${C.mute};font-size:12px;">${esc(b.paymentId ?? "")}</span>`)}
    ${v.advance ? row("Due", `<strong style="color:${C.redDeep};">${esc(v.balanceText)} at the counter</strong>`) : ""}
  </table>
  <p style="margin:16px 0 0;font:13px/1.6 ${SANS};color:${C.mute};">${
    inCalendar
      ? "It's in the Trix Bookings calendar. Drag the event to reschedule, delete it to cancel."
      : "Calendar sync is off, so add it to the calendar by hand."
  }</p>
</td></tr>
<tr><td style="background:${C.paper};padding:0 24px 24px;">
  <div style="border-top:1px solid ${C.line};padding-top:18px;font:700 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.mute};">Send on WhatsApp</div>
  <div style="margin-top:12px;">${waButton(toCustomer, `WhatsApp ${esc(b.name.split(" ")[0])}`)}${waButton(toGroup, "Share to group")}</div>
  <p style="margin:6px 0 0;font:12px/1.6 ${SANS};color:${C.mute};">The message is typed for you: tap Send. For the group, pick your team group first.</p>
</td></tr>`;
  return {
    to,
    subject: `${v.test ? "[TEST] " : ""}New booking · ${v.whenShort} · ${pkg.name} · ${
      v.advance ? `${v.amount} advance, ${v.balanceText} due` : v.amount
    }`,
    html: layout(v, `${b.name} · ${phone} · ${b.code}`, body),
    text: `New booking ${b.code}\n${v.whenLong}\n${pkg.name}: ${v.players}\n${b.name} · ${phone} · ${b.email}\nPaid ${v.amount}${
      v.advance ? ` advance; ${v.balanceText} due at the counter` : ""
    } (${b.paymentId ?? ""})\n\nWhatsApp the customer: ${toCustomer}\nShare to your group: ${toGroup}`,
  };
}

export function ownerConflictEmail(v: BookingView, to: string[], refundId: string | null): Email {
  const { b, pkg } = v;
  const body = `
<tr><td style="background:${C.paper};padding:24px;">
  <div style="font:700 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.redDeep};">${refundId ? "Late payment refunded" : "Action needed: refund this payment"}</div>
  <div style="margin-top:8px;font:800 26px/1.05 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">${esc(b.name)} paid after their hold ended</div>
  <p style="margin:12px 0 0;font:14px/1.6 ${SANS};color:${C.mute};">${esc(pkg.name)}, ${esc(v.whenLong)}. The slot was full by then, so the booking was not confirmed.
  ${
    refundId
      ? `A full refund (${esc(v.amount)}, ${esc(refundId)}) was started automatically. Nothing to do.`
      : `The automatic refund didn't go through. Please refund ${esc(v.amount)} for payment <strong>${esc(b.paymentId ?? "")}</strong> from the Razorpay dashboard.`
  }</p>
  <p style="margin:12px 0 0;font:14px/1.6 ${SANS};color:${C.mute};">Customer: ${esc(formatPhone(b.phone))} · ${esc(b.email)}</p>
</td></tr>`;
  return {
    to,
    subject: `${v.test ? "[TEST] " : ""}${refundId ? "Refunded" : "REFUND NEEDED"}: late payment ${b.code} · ${v.amount}`,
    html: layout(v, `Late payment for ${v.whenShort}`, body),
    text: `${b.name} paid ${v.amount} for ${pkg.name} (${v.whenLong}) after the hold ended; slot was full. ${
      refundId ? `Refund ${refundId} started.` : `Refund payment ${b.paymentId} from the Razorpay dashboard.`
    }`,
  };
}

// ------------------------------------------------------------------ owner changed it in the calendar

/** Customer: the range moved their booking (the owner dragged the calendar event). */
export function rescheduledEmail(v: BookingView, was: { date: string; start: string }): Email {
  const { b, pkg } = v;
  const before = `${dateLabel(was.date).long}, ${timeLabel(was.start)}`;
  const body = `
<tr><td style="background:${C.paper};padding:28px 24px 8px;">
  <div style="font:800 32px/1 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">New time for your lane.</div>
  <p style="margin:10px 0 0;font:15px/1.55 ${SANS};color:${C.mute};">Trix Arena has moved your booking <strong>${esc(b.code)}</strong>. Same booking, same code, new slot:</p>
</td></tr>
<tr><td style="background:${C.paper};padding:16px 24px 8px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};background:#f6f1e7;">
    <tr><td style="padding:16px 20px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("Now", `<strong>${esc(dateLabel(b.date).long)}</strong><br>${esc(v.time)}`)}
        ${row("Was", `<span style="text-decoration:line-through;color:${C.mute};">${esc(before)}</span>`)}
        ${row("Package", esc(pkg.name))}
        ${row("Code", `<strong>${esc(b.code)}</strong>`)}
      </table>
    </td></tr>
  </table>
</td></tr>
<tr><td style="background:${C.paper};padding:16px 24px 4px;">
  ${button(v.calendarUrl, "Add new time to Google Calendar", true)}${button(mapsHref, "Directions", false)}
</td></tr>
<tr><td style="background:${C.paper};padding:8px 24px 28px;font:14px/1.6 ${SANS};color:${C.mute};">
  Doesn't work for you? <a href="${whatsappHref(`Hi Trix Arena, about the new time for my booking ${b.code}`)}" style="color:${C.paperInk};">WhatsApp us</a> or call ${esc(SITE.phone.primary)} and we'll sort it out.<br>
  An updated calendar file (.ics) is attached for Apple or Outlook calendar.
</td></tr>`;
  return {
    to: b.email,
    subject: `${v.test ? "[TEST] " : ""}Booking moved: ${pkg.name}, now ${v.whenShort} · ${b.code}`,
    html: layout(v, `Now ${v.whenLong} (was ${before}) · ${b.code}`, body),
    text: [
      `Trix Arena has moved your booking ${b.code}.`,
      ``,
      `Now: ${v.whenLong}`,
      `Was: ${before}`,
      `${pkg.name}: ${v.players}`,
      ``,
      `Doesn't work for you? WhatsApp or call ${SITE.phone.primary}.`,
      `Add to Google Calendar: ${v.calendarUrl}`,
    ].join("\n"),
    replyTo: SITE.email,
    attachments: [
      {
        filename: `trix-arena-${b.code}.ics`,
        contentType: "text/calendar; charset=utf-8; method=PUBLISH",
        content: bookingIcs({
          id: b.id,
          code: b.code,
          date: b.date,
          start: b.start,
          end: b.end,
          title: `Trix Arena · ${pkg.name}`,
          description: `Booking ${b.code} · ${pkg.name} · ${v.players}. Arrive 10 minutes early for the safety briefing. ${SITE.phone.primary}`,
        }),
      },
    ],
  };
}

/** Customer: the range cancelled their booking (the owner deleted the calendar event). */
export function cancelledEmail(v: BookingView): Email {
  const { b, pkg } = v;
  const paid = b.provider !== "mock";
  const money = paid
    ? `If you paid online, we'll be in touch about your ${esc(v.amount)}. You can also WhatsApp us.`
    : `Questions? WhatsApp us.`;
  const body = `
<tr><td style="background:${C.paper};padding:28px 24px;">
  <div style="font:800 30px/1.05 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">Your booking has been cancelled.</div>
  <p style="margin:14px 0 0;font:15px/1.6 ${SANS};color:${C.mute};">Trix Arena has cancelled booking <strong>${esc(b.code)}</strong> for ${esc(pkg.name)} on ${esc(v.whenLong)}. ${money}</p>
  <p style="margin:14px 0 18px;font:15px/1.6 ${SANS};color:${C.mute};">Want another slot? Pick a time and it's yours:</p>
  ${button(v.bookUrl, "Book another time", true)}${button(whatsappHref(`Hi Trix Arena, about my cancelled booking ${b.code}`), "WhatsApp us", false)}
</td></tr>`;
  return {
    to: b.email,
    subject: `${v.test ? "[TEST] " : ""}Booking cancelled: ${pkg.name}, ${v.whenShort} · ${b.code}`,
    html: layout(v, `Booking ${b.code} for ${v.whenShort} has been cancelled`, body),
    text: `Trix Arena has cancelled booking ${b.code} (${pkg.name}, ${v.whenLong}). ${
      paid ? `If you paid online, we'll be in touch about your ${v.amount}.` : ""
    } WhatsApp us: ${whatsappHref(`About my cancelled booking ${b.code}`)} · Book another time: ${v.bookUrl}`,
    replyTo: SITE.email,
  };
}

// ------------------------------------------------------------------ owner page login

/** Owner: a link to set (first time) or reset the owner page password. */
export function ownerPasswordEmail(to: string, link: string, siteUrl: string, firstTime: boolean): Email {
  const title = firstTime ? "Set your owner page password" : "Reset your owner page password";
  const body = `
<tr><td style="background:${C.paper};padding:28px 24px;">
  <div style="font:700 10px/1 ${MONO};letter-spacing:2px;text-transform:uppercase;color:${C.redDeep};">Owner page</div>
  <div style="margin-top:8px;font:800 28px/1.05 ${DISPLAY};text-transform:uppercase;color:${C.paperInk};">${esc(title)}</div>
  <p style="margin:12px 0 18px;font:15px/1.6 ${SANS};color:${C.mute};">Tap the button to choose a ${firstTime ? "" : "new "}password for the bookings page. The link works for 30 minutes, once. ${
    firstTime ? "" : "Your old password stops working, and every device is signed out."
  }</p>
  ${button(link, firstTime ? "Set password" : "Reset password", true)}
  <p style="margin:18px 0 0;font:13px/1.6 ${SANS};color:${C.mute};">Didn't ask for this? Ignore this email: nothing changes unless the button is used.</p>
</td></tr>`;
  return {
    to,
    subject: `${title} · Trix Arena`,
    html: layout({ test: false, logo: `${siteUrl}/apple-icon.png` }, title, body),
    text: `${title}: ${link}\nThe link works for 30 minutes, once. Didn't ask for this? Ignore this email.`,
  };
}

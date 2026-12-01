"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Badge } from "@/components/brand/Badge";
import { CrossedRifles } from "@/components/brand/CrossedRifles";
import { ClockIcon, MapPinIcon, WhatsAppIcon } from "@/components/ui/icons";
import { PACKAGES, formatINR, totalPellets } from "@/content/packages";
import { SITE } from "@/content/site";
import { mapsHref, whatsappHref } from "@/lib/contact";
import { googleCalendarHref } from "@/lib/booking/links";
import { dateLabel, timeRange } from "@/lib/booking/slots";
import type { Booking } from "@/lib/booking/types";

/**
 * The confirmation ticket, plus what to do with it. Direct UPI bookings arrive here as
 * "pending" (lane held, the range still has to see the money): same pass, marked as such,
 * with a one-tap WhatsApp to the range carrying the code and UTR.
 */
export function RangePass({ booking, demo = false, utr }: { booking: Booking; demo?: boolean; utr?: string }) {
  const pending = booking.status === "pending";
  const ticket = useRef<HTMLDivElement>(null);
  const [qr, setQr] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const pkg = PACKAGES.find((p) => p.id === booking.packageId)!;
  const duo = pkg.format === "duo";
  const first = booking.customer.name.split(" ")[0];
  const blue = booking.customer.blueName || first;
  const red = booking.customer.redName || "Player Red";
  const when = `${dateLabel(booking.date).short} · ${timeRange(booking.start)}`;

  useEffect(() => {
    QRCode.toDataURL(`TRIX-ARENA:${booking.code}`, {
      margin: 0,
      width: 320,
      color: { dark: "#1a1a1c", light: "#efe9dc" },
      errorCorrectionLevel: "M",
    }).then(setQr);
  }, [booking.code]);

  const download = async () => {
    if (!ticket.current) return;
    setSaving(true);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(ticket.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `trix-range-pass-${booking.code}.png`;
      a.click();
    } finally {
      setSaving(false);
    }
  };

  const share = `https://wa.me/?text=${encodeURIComponent(
    `Lane booked at Trix Arena! ${pkg.name}, ${when}. Booking ${booking.code}.${duo ? ` ${blue} vs ${red}. Who's the better shot?` : ""}`,
  )}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center border border-blue/50 bg-blue/10 text-blue"
          aria-hidden
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="square"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <div>
          <p className="font-display text-3xl leading-none font-extrabold uppercase">
            {pending ? "Lane held for you." : "Lane booked."}
          </p>
          <p className="mt-1 text-sm text-mute">
            {pending
              ? `The range is checking your UPI payment. You'll get the confirmation at ${booking.customer.email}, usually within the hour (12 noon – 9 PM).`
              : `Confirmation sent to ${booking.customer.email}.`}
            {demo && " Test booking: no money was taken."}
          </p>
        </div>
      </div>

      {pending && (
        <a
          href={whatsappHref(
            `Hi Trix Arena, I've paid ${formatINR(booking.amount)} by UPI for booking ${booking.code} (${pkg.name}, ${when}).${utr ? ` UTR: ${utr}` : ""}`,
          )}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 bg-[#25d366] px-5 py-3.5 font-sans text-[0.95rem] font-semibold tracking-[0.04em] text-ink uppercase"
        >
          <WhatsAppIcon className="size-5" /> Send payment details on WhatsApp
        </a>
      )}

      {/* the ticket (also what the PNG download captures) */}
      <div
        ref={ticket}
        className="paper relative overflow-hidden text-paper-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/0.9)]"
      >
        <CrossedRifles className="pointer-events-none absolute -right-10 -bottom-6 w-64 text-paper-ink/[0.06]" />
        <div className="relative grid grid-cols-[1fr_auto]">
          <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <Badge paint="var(--color-paper-ink)" className="size-8" />
              <span className="eyebrow text-[0.6rem] leading-snug">
                Trix Arena
                <br />
                Range Pass
              </span>
            </div>
            <div>
              <span className="eyebrow text-[0.65rem] text-red-deep">{pkg.name}</span>
              {duo ? (
                <p className="font-display mt-1 text-[1.9rem] leading-[0.95] font-extrabold uppercase">
                  <span className="text-blue-deep">{blue}</span> <span className="text-paper-mute">vs</span>{" "}
                  <span className="text-red-deep">{red}</span>
                </p>
              ) : (
                <p className="font-display mt-1 text-[1.9rem] leading-[0.95] font-extrabold uppercase">
                  {booking.customer.name}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm sm:grid-cols-2 sm:gap-x-4">
              <div className="col-span-2">
                <dt className="eyebrow text-[0.6rem] text-paper-mute">When</dt>
                <dd className="data mt-0.5 text-[0.8rem]">
                  <span className="font-semibold">{dateLabel(booking.date).short}</span>
                  <br />
                  {timeRange(booking.start)}
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-[0.6rem] text-paper-mute">Loadout</dt>
                <dd className="data mt-0.5 text-[0.8rem]">
                  {pkg.loadout.length} guns
                  <br />
                  {totalPellets(pkg)} pellets
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-[0.6rem] text-paper-mute">{pending ? "Paid · UPI" : "Paid"}</dt>
                <dd className="data mt-0.5 text-[0.8rem]">
                  {formatINR(booking.amount)}
                  {pending && <span className="block text-[0.65rem] text-red-deep uppercase">Being verified</span>}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="eyebrow text-[0.6rem] text-paper-mute">Where</dt>
                <dd className="data mt-0.5 text-[0.8rem]">{SITE.area}</dd>
              </div>
            </dl>
          </div>
          {/* tear-off stub */}
          <div className="relative flex w-[100px] flex-col items-center justify-center gap-2 border-l border-dashed border-paper-ink/40 p-2.5 sm:w-[132px] sm:p-3">
            <span aria-hidden className="absolute -top-3 -left-3 size-6 rounded-full bg-ink" />
            <span aria-hidden className="absolute -bottom-3 -left-3 size-6 rounded-full bg-ink" />
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              <img src={qr} alt={`QR code for booking ${booking.code}`} className="w-full" />
            ) : (
              <span className="aspect-square w-full animate-pulse bg-paper-2" />
            )}
            <span className="data text-sm font-semibold tracking-[0.12em]">{booking.code}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={download}
          disabled={saving}
          className="eyebrow flex items-center justify-center gap-2 border border-steel bg-ink-2 py-3.5 text-bone transition-colors hover:border-bone/50 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save pass"}
        </button>
        <a
          href={googleCalendarHref({ ...booking, title: pkg.name })}
          target="_blank"
          rel="noreferrer"
          className="eyebrow flex items-center justify-center gap-2 border border-steel bg-ink-2 py-3.5 text-bone transition-colors hover:border-bone/50"
        >
          <ClockIcon className="size-4" /> Add to calendar
        </a>
        <a
          href={share}
          target="_blank"
          rel="noreferrer"
          className="eyebrow flex items-center justify-center gap-2 border border-steel bg-ink-2 py-3.5 text-bone transition-colors hover:border-bone/50"
        >
          <WhatsAppIcon className="size-4" /> Share
        </a>
        <a
          href={mapsHref}
          target="_blank"
          rel="noreferrer"
          className="eyebrow flex items-center justify-center gap-2 border border-steel bg-ink-2 py-3.5 text-bone transition-colors hover:border-bone/50"
        >
          <MapPinIcon className="size-4" /> Directions
        </a>
      </div>
      <p className="text-xs text-mute">
        Show this pass (or just your booking code) at the counter. Need to move your slot? Call or WhatsApp us at least
        24 hours before.
      </p>
    </div>
  );
}

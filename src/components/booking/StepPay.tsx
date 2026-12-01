"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ClockIcon, WhatsAppIcon } from "@/components/ui/icons";
import { formatINR, type Package } from "@/content/packages";
import { formatPhone, type Details } from "@/lib/booking/schema";
import { whatsappHref } from "@/lib/contact";
import { dateLabel, timeRange } from "@/lib/booking/slots";
import { Field } from "./Field";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-steel/50 py-3 last:border-0">
      <dt className="eyebrow text-mute">{k}</dt>
      <dd className="text-right text-bone">{v}</dd>
    </div>
  );
}

/** "09:42" until the hold expires; calls onExpire once at zero. */
export function HoldTimer({ expiresAt, onExpire }: { expiresAt: string; onExpire: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(expiresAt).getTime() - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      const ms = Math.max(0, new Date(expiresAt).getTime() - Date.now());
      setLeft(ms);
      if (ms === 0) {
        window.clearInterval(id);
        onExpire();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpire]);
  const s = Math.ceil(left / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return (
    <span
      className={`inline-flex items-center gap-2 border px-3 py-2 ${s < 60 ? "border-red text-red" : "border-blue/40 text-blue"}`}
      role="timer"
      aria-live="off"
    >
      <ClockIcon className="size-4" />
      <span className="eyebrow">Lane held for</span>
      <span className="data text-sm">
        {mm}:{ss}
      </span>
    </span>
  );
}

export type UpiPayment = { uri: string; code: string; payeeName: string };

/**
 * Direct UPI: a QR (laptops: scan with the phone) and an "open UPI app" button (phones),
 * both carrying the exact amount and the booking code as the note; then the UTR box.
 */
function UpiPay({
  pkg,
  upi,
  utr,
  utrError,
  onUtr,
  when,
}: {
  pkg: Package;
  upi: UpiPayment;
  utr: string;
  utrError?: string;
  onUtr: (v: string) => void;
  when: string;
}) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toDataURL(upi.uri, { margin: 1, width: 360, errorCorrectionLevel: "M" }).then(setQr);
  }, [upi.uri]);
  const help = whatsappHref(
    `Hi Trix Arena, I've paid ${formatINR(pkg.price)} by UPI for booking ${upi.code} (${pkg.name}, ${when}).${
      utr ? ` UTR: ${utr}` : " I can't find the UTR, screenshot attached."
    }`,
  );
  return (
    <section aria-label="Pay by UPI" className="flex flex-col gap-5 border border-blue/30 bg-blue/[0.04] p-4 sm:p-5">
      <div>
        <span className="eyebrow text-blue">Step 1 · Pay {formatINR(pkg.price)} by UPI</span>
        <p className="mt-1.5 text-sm text-mute">
          Amount and note <span className="data text-bone">{upi.code}</span> are filled in for you. Keep them as they
          are.
        </p>
      </div>
      <a
        href={upi.uri}
        className="flex h-13 items-center justify-center gap-2 bg-blue px-5 font-sans text-[0.95rem] font-semibold tracking-[0.06em] text-ink uppercase lg:hidden"
      >
        Pay {formatINR(pkg.price)} with UPI app
      </a>
      <div className="flex items-center gap-4">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element -- generated data URL
          <img
            src={qr}
            alt={`UPI QR for ${formatINR(pkg.price)}, note ${upi.code}`}
            className="size-36 shrink-0 bg-white p-1.5 sm:size-44"
          />
        ) : (
          <span className="size-36 shrink-0 animate-pulse bg-ink-3 sm:size-44" />
        )}
        <p className="text-sm text-mute">
          <span className="hidden lg:inline">Scan with any UPI app on your phone: GPay, PhonePe, Paytm, BHIM.</span>
          <span className="lg:hidden">Or scan this from another phone.</span>
          <br />
          <span className="mt-2 inline-block text-bone">Paying {upi.payeeName}</span>
        </p>
      </div>

      <div className="border-t border-steel/60 pt-4">
        <span className="eyebrow text-blue">Step 2 · Tell us it&apos;s paid</span>
        <Field
          id="utr"
          label="UPI Ref No. / UTR (12 digits)"
          className="mt-3"
          inputMode="numeric"
          autoComplete="off"
          maxLength={16}
          placeholder="e.g. 431234567890"
          value={utr}
          onChange={(e) => onUtr(e.target.value.replace(/[^\d\s]/g, ""))}
          error={utrError}
          hint="In your UPI app, open this payment: it's the 12-digit UPI Ref No. (also called UTR)."
        />
        <a
          href={help}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 text-sm text-bone underline decoration-steel underline-offset-4"
        >
          <WhatsAppIcon className="size-4" /> Paid but stuck? WhatsApp us
        </a>
      </div>
    </section>
  );
}

/** Step 4: review the booking while the lane is held, then pay. */
export function StepPay({
  pkg,
  date,
  start,
  details,
  expiresAt,
  onExpire,
  upi,
  utr = "",
  utrError,
  onUtr,
}: {
  pkg: Package;
  date: string;
  start: string;
  details: Details;
  expiresAt: string;
  onExpire: () => void;
  upi?: UpiPayment;
  utr?: string;
  utrError?: string;
  onUtr?: (v: string) => void;
}) {
  const players =
    pkg.format === "duo"
      ? `${details.blueName || details.name.split(" ")[0]} vs ${details.redName || "Player Red"}`
      : details.name;
  return (
    <div className="flex flex-col gap-6">
      <HoldTimer expiresAt={expiresAt} onExpire={onExpire} />
      <dl>
        <Row k="Experience" v={<span className="font-display text-xl font-extrabold uppercase">{pkg.name}</span>} />
        <Row k="When" v={`${dateLabel(date).short} · ${timeRange(start)}`} />
        <Row k={pkg.format === "duo" ? "Players" : "Shooter"} v={players} />
        <Row
          k="Contact"
          v={
            <span className="data flex flex-col text-sm">
              <span>{formatPhone(details.phone)}</span>
              <span className="break-all">{details.email}</span>
            </span>
          }
        />
        <Row k="Total" v={<span className="data text-2xl">{formatINR(pkg.price)}</span>} />
      </dl>
      {upi && onUtr ? (
        <>
          <UpiPay
            pkg={pkg}
            upi={upi}
            utr={utr}
            utrError={utrError}
            onUtr={onUtr}
            when={`${dateLabel(date).short}, ${timeRange(start)}`}
          />
          <p className="text-xs text-mute">
            Your lane is yours as soon as you enter the UTR; the range confirms the payment shortly after (12 noon – 9
            PM). Free reschedule up to 24 hours before; no online cancellations.
          </p>
        </>
      ) : (
        <p className="text-xs text-mute">
          Full payment now, securely through Razorpay (UPI, cards, netbanking). Free reschedule up to 24 hours before;
          no online cancellations.
        </p>
      )}
    </div>
  );
}

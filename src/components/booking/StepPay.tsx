"use client";

import { useEffect, useState } from "react";
import { ClockIcon } from "@/components/ui/icons";
import { formatINR, type Package } from "@/content/packages";
import { formatPhone, type Details } from "@/lib/booking/schema";
import { dateLabel, timeRange } from "@/lib/booking/slots";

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

/** Step 4: review the booking while the lane is held, then pay. */
export function StepPay({
  pkg,
  date,
  start,
  details,
  expiresAt,
  onExpire,
}: {
  pkg: Package;
  date: string;
  start: string;
  details: Details;
  expiresAt: string;
  onExpire: () => void;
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
      <p className="text-xs text-mute">
        Full payment now, securely through Razorpay (UPI, cards, netbanking). Free reschedule up to 24 hours before; no
        online cancellations.
      </p>
    </div>
  );
}

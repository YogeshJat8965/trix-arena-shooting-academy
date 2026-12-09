"use client";

import { useEffect, useState } from "react";
import { ClockIcon } from "@/components/ui/icons";
import { formatINR, type Package } from "@/content/packages";
import { advanceChoices } from "@/lib/booking/config";
import { batchesLabel, isGroup, type Plan } from "@/lib/booking/plan";
import { formatPhone, type Details } from "@/lib/booking/schema";
import { addHours, dateLabel, timeLabel } from "@/lib/booking/slots";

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

/**
 * Pay in full (default) or an advance now and the rest at the counter. The radio cards
 * show both halves of the money, so nobody is surprised at the range.
 */
function PayOptions({
  price,
  groupPeople,
  advance,
  onChange,
}: {
  price: number;
  /** A group: the advance is per person. */
  groupPeople?: number;
  advance?: number;
  onChange: (advance?: number) => void;
}) {
  const options = [
    { value: undefined, title: "Pay in full", now: price, note: "Nothing to pay at the range" },
    ...advanceChoices(price, groupPeople).map((a) => ({
      value: a,
      title: groupPeople ? `${formatINR(a)} advance (${formatINR(a / groupPeople)} each)` : `${formatINR(a)} advance`,
      now: a,
      note: `${formatINR(price - a)} at the counter`,
    })),
  ];
  return (
    <fieldset className="flex min-w-0 flex-col gap-2.5">
      <legend className="eyebrow mb-3 text-bone">How do you want to pay?</legend>
      {options.map((o) => {
        const on = advance === o.value;
        return (
          <label
            key={o.value ?? "full"}
            className={`flex cursor-pointer items-center gap-3.5 border px-4 py-3.5 outline-offset-3 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-blue ${
              on ? "border-red bg-ink-3" : "border-steel bg-ink-2 hover:border-bone/40"
            }`}
          >
            <input type="radio" name="pay" checked={on} onChange={() => onChange(o.value)} className="sr-only" />
            <span
              aria-hidden
              className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-red" : "border-steel"}`}
            >
              {on && <span className="size-2 rounded-full bg-red" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-bone">{o.title}</span>
              <span className="block text-sm text-mute">{o.note}</span>
            </span>
            <span className="data text-right text-lg text-bone">
              {formatINR(o.now)}
              <span className="block text-[0.65rem] text-mute">now</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Step 4: review the booking while the lane is held, then pay. */
export function StepPay({
  pkg,
  price,
  plan,
  date,
  start,
  details,
  expiresAt,
  onExpire,
  advance,
  onAdvance,
}: {
  pkg: Package;
  /** Rupees for the whole booking (a group: per person × people). */
  price: number;
  plan: Plan;
  date: string;
  start: string;
  details: Details;
  expiresAt: string;
  onExpire: () => void;
  /** ₹ advance chosen; undefined = pay in full. */
  advance?: number;
  onAdvance: (advance?: number) => void;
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
        <Row
          k="When"
          v={`${dateLabel(date).short} · ${timeLabel(start)} – ${timeLabel(addHours(start, plan.hours))}`}
        />
        {isGroup(pkg) ? (
          <>
            <Row
              k="Group"
              v={`${plan.people} people · ${plan.lanes} lanes${plan.hours > 1 ? ` · ${batchesLabel(plan)}, back to back` : ""}`}
            />
            <Row k="Booked by" v={players} />
          </>
        ) : (
          <Row k={pkg.format === "duo" ? "Players" : "Shooter"} v={players} />
        )}
        <Row
          k="Contact"
          v={
            <span className="data flex flex-col text-sm">
              <span>{formatPhone(details.phone)}</span>
              <span className="break-all">{details.email}</span>
            </span>
          }
        />
        <Row
          k="Total"
          v={
            <span className="data flex flex-col items-end">
              <span className="text-2xl">{formatINR(price)}</span>
              {isGroup(pkg) && (
                <span className="text-xs text-mute">
                  {plan.people} × {formatINR(pkg.price)}
                </span>
              )}
            </span>
          }
        />
      </dl>
      <PayOptions
        price={price}
        groupPeople={isGroup(pkg) ? plan.people : undefined}
        advance={advance}
        onChange={onAdvance}
      />
      {advance ? (
        <dl className="border border-steel/60 bg-ink-2 px-4">
          <Row k="Pay now" v={<span className="data text-lg">{formatINR(advance)}</span>} />
          <Row k="At the counter" v={<span className="data text-lg text-red">{formatINR(price - advance)}</span>} />
        </dl>
      ) : null}
      <p className="text-xs text-mute">
        {advance
          ? `Pay ${formatINR(advance)} now through Razorpay (UPI, cards, netbanking) and ${formatINR(price - advance)} at the counter (cash, UPI or card). The advance is non-refundable. Need to move your slot? Call or WhatsApp us at least 24 hours before.`
          : "Full payment now, securely through Razorpay (UPI, cards, netbanking). Need to move your slot? Call or WhatsApp us at least 24 hours before. No online cancellations."}
      </p>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/content/packages";
import { dateLabel, istNow, timeLabel, toMinutes } from "@/lib/booking/slots";
import type { OwnerBooking } from "@/server/booking/service";
import { Modal } from "./Modal";
import { OwnerApiError, ownerPost } from "./ownerApi";

/** Money that actually came in for a booking: when booking, plus the counter payment. */
const takenSoFar = (b: OwnerBooking) => b.paid + (b.balanceCollectedAt ? b.total - b.paid : 0);

/**
 * The owner cancels a booking: first a warning (what happens, money isn't refunded by
 * itself, can't be undone), then their password. Only then is it cancelled.
 */
export function CancelDialog({
  booking: b,
  ownerKey,
  onClose,
  onCancelled,
  onLoggedOut,
}: {
  booking: OwnerBooking;
  ownerKey: string;
  onClose: () => void;
  onCancelled: (b: OwnerBooking) => void;
  onLoggedOut: () => void;
}) {
  const [step, setStep] = useState<"warn" | "password">("warn");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const now = istNow(new Date());
  const upcoming = b.date > now.date || (b.date === now.date && toMinutes(b.start) > now.minutes);
  const money = takenSoFar(b);
  const when = `${dateLabel(b.date).short}, ${timeLabel(b.start)}–${timeLabel(b.end)}`;

  useEffect(() => {
    (step === "warn" ? keep.current : input.current)?.focus();
  }, [step]);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      onCancelled(await ownerPost<OwnerBooking>("/api/owner/cancel", { key: ownerKey, bookingId: b.id, password }));
    } catch (err) {
      if (err instanceof OwnerApiError && err.code === "unauthorized") return onLoggedOut();
      setError(err instanceof Error ? err.message : "Couldn't cancel. Try again.");
      setPassword("");
      setBusy(false);
      input.current?.focus();
    }
  };

  return (
    <Modal labelledBy="cancel-title" describedBy="cancel-what" danger busy={busy} onClose={onClose}>
      <div>
        <p className="eyebrow text-red">Cancel booking</p>
        <h2 id="cancel-title" className="font-display mt-1 text-3xl leading-none font-extrabold uppercase">
          {step === "warn" ? "Cancel this booking?" : "Confirm with your password"}
        </h2>
      </div>

      <div className="border border-steel bg-ink p-3 text-sm">
        <p className="data text-bone">{b.code}</p>
        <p className="mt-1 font-medium text-bone">{b.name}</p>
        <p className="text-mute">
          {when}
          {b.lanes > 1 ? ` · ${b.lanes} lanes` : ""} · {b.packageName}
        </p>
      </div>

      {step === "warn" ? (
        <>
          <ul id="cancel-what" className="flex list-disc flex-col gap-2 pl-5 text-sm text-bone">
            <li>
              {b.lanes > 1 ? `The ${b.lanes} lanes come` : "The lane comes"} free on the website straight away, and
              it&apos;s removed from the calendar.
            </li>
            <li>
              {upcoming && b.email
                ? `${b.email} gets an email saying it's cancelled.`
                : upcoming
                  ? "No email address on this booking, so tell the customer yourself."
                  : "The time has already started or passed, so no email is sent."}
            </li>
            {money > 0 ? (
              <li className="text-red">
                {formatINR(money)} was paid. Nothing is refunded automatically: give it back yourself (cash, or a refund
                from Razorpay) if you want to.
              </li>
            ) : (
              <li>Nothing was paid on this booking.</li>
            )}
            <li className="font-semibold">This can&apos;t be undone.</li>
          </ul>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={keep}
              type="button"
              onClick={onClose}
              className="eyebrow border border-steel px-5 py-3 text-bone hover:border-bone/60"
            >
              Keep booking
            </button>
            <button
              type="button"
              onClick={() => setStep("password")}
              className="eyebrow bg-red-cta px-5 py-3 text-white"
            >
              Yes, cancel it
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span id="cancel-what" className="text-sm text-mute">
              Type the owner password to cancel {b.code}.
            </span>
            <input
              ref={input}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border border-steel bg-ink px-3.5 py-3 text-bone focus:border-blue focus:outline-none"
            />
          </label>
          {error && (
            <p role="alert" className="border border-red/40 bg-red/10 p-3 text-sm text-bone">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep("warn");
                setError(null);
                setPassword("");
              }}
              className="eyebrow border border-steel px-5 py-3 text-bone hover:border-bone/60 disabled:opacity-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={!password || busy}
              className="eyebrow bg-red-cta px-5 py-3 text-white disabled:opacity-50"
            >
              {busy ? "Cancelling…" : "Cancel booking"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

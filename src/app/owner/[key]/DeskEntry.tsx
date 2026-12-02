"use client";

import { useEffect, useMemo, useState } from "react";
import { PACKAGES, formatINR } from "@/content/packages";
import { BOOKING } from "@/lib/booking/config";
import { addDays, dateLabel, istNow, timeLabel } from "@/lib/booking/slots";
import type { OwnerBooking } from "@/server/booking/service";
import { OwnerApiError, ownerPost } from "./ownerApi";

type Slots = { date: string; closed: boolean; slots: { start: string; lanesLeft: number }[] };
type PaidVia = "none" | "cash" | "online";

const LIVE = PACKAGES.filter((p) => p.active);
const field =
  "w-full border border-steel bg-ink px-3 py-2.5 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none";

function Label({ text, children, wide }: { text: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="eyebrow text-[0.65rem] text-mute">{text}</span>
      {children}
    </label>
  );
}

/**
 * The owner adds a booking by hand (walk-in, phone, franchise). Shows lanes left per slot
 * for the chosen day; the price starts at the package price and can be changed; whatever
 * isn't paid now shows as due. It takes a lane and goes into the calendar like any booking.
 */
export function DeskEntry({
  ownerKey,
  onDone,
  onCancel,
  onLoggedOut,
}: {
  ownerKey: string;
  onDone: (b: OwnerBooking) => void;
  onCancel: () => void;
  onLoggedOut: () => void;
}) {
  const today = istNow(new Date()).date;
  const last = addDays(today, BOOKING.deskDaysAhead);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<Slots | null>(null);
  const [start, setStart] = useState("");
  const [packageId, setPackageId] = useState(LIVE[0]?.id ?? "");
  const pkg = useMemo(() => LIVE.find((p) => p.id === packageId), [packageId]);
  const [price, setPrice] = useState(String(LIVE[0]?.price ?? ""));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [blueName, setBlueName] = useState("");
  const [redName, setRedName] = useState("");
  const [note, setNote] = useState("");
  const [paidVia, setPaidVia] = useState<PaidVia>("none");
  const [paid, setPaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // lanes left for the chosen day
  useEffect(() => {
    let live = true;
    ownerPost<Slots>("/api/owner/slots", { key: ownerKey, date })
      .then((s) => {
        if (!live) return;
        setSlots(s);
        setStart((cur) => (s.slots.some((x) => x.start === cur && x.lanesLeft > 0) ? cur : ""));
      })
      .catch((e) => {
        if (e instanceof OwnerApiError && e.code === "unauthorized") return onLoggedOut();
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [ownerKey, date, onLoggedOut]);

  const priceNum = Number(price);
  const paidNum = paidVia === "none" ? 0 : Number(paid);
  const due = Number.isFinite(priceNum) && Number.isFinite(paidNum) ? Math.max(0, priceNum - paidNum) : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const b = await ownerPost<OwnerBooking>("/api/owner/create", {
        key: ownerKey,
        packageId,
        date,
        start,
        name,
        phone,
        email,
        blueName: pkg?.format === "duo" ? blueName : undefined,
        redName: pkg?.format === "duo" ? redName : undefined,
        note,
        price: Math.round(priceNum),
        paid: Math.round(paidNum),
        paidVia: paidVia === "none" ? null : paidVia,
      });
      onDone(b);
    } catch (err) {
      if (err instanceof OwnerApiError && err.code === "unauthorized") return onLoggedOut();
      setError(err instanceof Error ? err.message : "Couldn't add the booking.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 border border-blue/40 bg-ink-2 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-blue">New booking</p>
          <p className="mt-1 text-sm text-mute">
            Walk-in, phone or franchise. Takes a lane and goes into the calendar. No email is sent.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-mute underline underline-offset-4 hover:text-bone"
        >
          Cancel
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Date">
          <input
            type="date"
            required
            min={today}
            max={last}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className={field}
          />
        </Label>
        <Label text={slots?.closed ? "Time · closed that day" : "Time (lanes left)"}>
          <select required value={start} onChange={(e) => setStart(e.target.value)} className={field}>
            <option value="" disabled>
              {slots ? "Pick a slot" : "Loading…"}
            </option>
            {slots?.slots.map((s) => (
              <option key={s.start} value={s.start} disabled={s.lanesLeft === 0}>
                {timeLabel(s.start)} · {s.lanesLeft === 0 ? "full" : `${s.lanesLeft} of ${BOOKING.lanes} free`}
              </option>
            ))}
          </select>
        </Label>
        <Label text="Package">
          <select
            value={packageId}
            onChange={(e) => {
              setPackageId(e.target.value);
              const p = LIVE.find((x) => x.id === e.target.value);
              if (p) setPrice(String(p.price));
            }}
            className={field}
          >
            {LIVE.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatINR(p.price)}
              </option>
            ))}
          </select>
        </Label>
        <Label text="Price (₹) · change for a franchise rate">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={`${field} data`}
          />
        </Label>
        <Label text="Name">
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={field}
          />
        </Label>
        <Label text="Mobile (optional)">
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98765 43210"
            className={field}
          />
        </Label>
        <Label text="Email (optional)">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </Label>
        <Label text="Note (optional)">
          <input
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Franchise: … / Walk-in / Phone"
            className={field}
          />
        </Label>
        {pkg?.format === "duo" && (
          <>
            <Label text="Player Blue (optional)">
              <input maxLength={24} value={blueName} onChange={(e) => setBlueName(e.target.value)} className={field} />
            </Label>
            <Label text="Player Red (optional)">
              <input maxLength={24} value={redName} onChange={(e) => setRedName(e.target.value)} className={field} />
            </Label>
          </>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="eyebrow mb-2 text-[0.65rem] text-mute">Payment now</legend>
        <div className="grid grid-cols-3 border border-steel">
          {(
            [
              ["none", "Not paid"],
              ["cash", "Cash"],
              ["online", "Online"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={paidVia === v}
              onClick={() => {
                setPaidVia(v);
                if (v !== "none" && !paid) setPaid(price);
              }}
              className={`eyebrow py-3 ${paidVia === v ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {paidVia !== "none" && (
          <Label text={`Amount paid by ${paidVia === "cash" ? "cash" : "online (UPI / QR / card)"} (₹)`}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={priceNum || undefined}
              required
              value={paid}
              onChange={(e) => setPaid(e.target.value)}
              className={`${field} data`}
            />
          </Label>
        )}
        <p className="data text-sm text-mute">
          Price {formatINR(Number.isFinite(priceNum) ? priceNum : 0)} · paid {formatINR(paidNum || 0)} ·{" "}
          <span className={due > 0 ? "text-red" : "text-[#25d366]"}>
            {due > 0 ? `due ${formatINR(due)}` : "nothing due"}
          </span>
        </p>
      </fieldset>

      {error && (
        <p role="alert" className="border border-red/40 bg-red/10 p-3 text-sm text-bone">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !start || !name}
        className="h-12 bg-bone font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
      >
        {busy ? "Adding…" : `Add booking · ${dateLabel(date).short}${start ? `, ${timeLabel(start)}` : ""}`}
      </button>
    </form>
  );
}

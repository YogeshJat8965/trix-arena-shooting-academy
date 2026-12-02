"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MonthPicker, monthDays, monthOf } from "@/components/booking/MonthPicker";
import { PACKAGES, formatINR } from "@/content/packages";
import { bookingApi } from "@/lib/booking/api";
import { BOOKING } from "@/lib/booking/config";
import { addDays, addHours, closingTime, dateLabel, istNow, timeLabel } from "@/lib/booking/slots";
import type { DayAvailability } from "@/lib/booking/types";
import type { OwnerBooking } from "@/server/booking/service";
import { OwnerApiError, ownerPost } from "./ownerApi";

type DaySlots = { date: string; closed: boolean; slots: { start: string; lanesLeft: number }[] };
type PaidVia = "none" | "cash" | "online";

const LIVE = PACKAGES.filter((p) => p.active);
const field =
  "w-full border border-steel bg-ink px-3 py-2.5 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none";
const seg = (on: boolean) =>
  `eyebrow min-w-11 px-3 py-2.5 transition-colors ${on ? "bg-bone text-ink" : "text-mute hover:text-bone"}`;

function Label({ text, children, wide }: { text: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="eyebrow text-[0.65rem] text-mute">{text}</span>
      {children}
    </label>
  );
}

function LaneDots({ left }: { left: number }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: BOOKING.lanes }, (_, i) => (
        <span
          key={i}
          className={`size-1.5 rounded-full ${i < left ? "bg-current" : "border border-current opacity-40"}`}
        />
      ))}
    </span>
  );
}

/**
 * The owner adds a booking by hand (walk-in, phone, franchise, a group): a day from the
 * calendar, a start time, how many lanes and for how many hours (3 lanes × 3 hours at 1 PM
 * = 1–4 PM). Every hour of that span must have the lanes free right now; the server checks
 * again when saving. Price starts at package × lanes × hours and can be changed; whatever
 * isn't paid now shows as due. It takes the lanes on the website and goes into the calendar.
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
  const last = addDays(today, BOOKING.deskDaysAhead - 1);
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const [monthCache, setMonthCache] = useState<Record<string, DayAvailability>>({});
  const [day, setDay] = useState<DaySlots | null>(null);
  const [start, setStart] = useState("");
  const [lanes, setLanes] = useState(1);
  const [hours, setHours] = useState(1);
  const [packageId, setPackageId] = useState(LIVE[0]?.id ?? "");
  const pkg = useMemo(() => LIVE.find((p) => p.id === packageId), [packageId]);
  const [priceEdit, setPriceEdit] = useState<string | null>(null); // null = automatic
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
  const times = useRef<HTMLDivElement>(null);

  // the month's days (dots in the calendar)
  useEffect(() => {
    const want = monthDays(month).filter((d) => d >= today && d <= last);
    if (!want.length || want.every((d) => monthCache[d])) return;
    let live = true;
    bookingApi.availability({ from: want[0], days: want.length }).then(
      (res) => {
        if (!live) return;
        setMonthCache((c) => {
          const next = { ...c };
          for (const d of res) next[d.date] = d;
          return next;
        });
      },
      () => undefined, // the dots are a hint; the day's own lanes load below
    );
    return () => {
      live = false;
    };
  }, [month, today, last, monthCache]);

  // the chosen day's lanes, per hour (today's earlier hours included: a walk-in written down late)
  useEffect(() => {
    let live = true;
    ownerPost<DaySlots>("/api/owner/slots", { key: ownerKey, date })
      .then((s) => live && setDay(s))
      .catch((e) => {
        if (e instanceof OwnerApiError && e.code === "unauthorized") return onLoggedOut();
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [ownerKey, date, onLoggedOut]);

  const shown = day?.date === date ? day : null;
  const maxHours = start
    ? Math.max(1, (Number(closingTime().slice(0, 2)) * 60 - Number(start.slice(0, 2)) * 60) / 60)
    : 9;
  const end = start ? addHours(start, Math.min(hours, maxHours)) : "";
  const span = shown && start ? shown.slots.filter((s) => s.start >= start && s.start < end) : [];
  const short = span.find((s) => s.lanesLeft < lanes);
  const autoPrice = (pkg?.price ?? 0) * lanes * Math.min(hours, maxHours);
  const priceNum = priceEdit === null ? autoPrice : Number(priceEdit);
  const paidNum = paidVia === "none" ? 0 : Number(paid);
  const due = Number.isFinite(priceNum) && Number.isFinite(paidNum) ? Math.max(0, priceNum - paidNum) : 0;
  const ready = !!start && !short && !!name && !busy && !!shown && !shown.closed;

  const pickDay = (d: string) => {
    setDate(d);
    setStart("");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      times.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const b = await ownerPost<OwnerBooking>("/api/owner/create", {
        key: ownerKey,
        packageId,
        date,
        start,
        lanes,
        hours: Math.min(hours, maxHours),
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
      // lanes may have changed meanwhile: reload the day
      ownerPost<DaySlots>("/api/owner/slots", { key: ownerKey, date }).then(setDay, () => undefined);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 border border-blue/40 bg-ink-2 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-blue">New booking</p>
          <p className="mt-1 text-sm text-mute">
            Walk-in, phone, franchise or a group. Takes the lanes on the website and goes into the calendar. No email is
            sent.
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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* day */}
        <div className="flex flex-col gap-2">
          <span className="eyebrow text-[0.65rem] text-mute">Day</span>
          <MonthPicker
            month={month}
            today={today}
            last={last}
            selected={date}
            dayOf={(d) => monthCache[d]}
            onMonth={setMonth}
            onPick={pickDay}
            pickAny
          />
        </div>

        {/* time, lanes, hours */}
        <div ref={times} className="flex scroll-mt-4 flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="eyebrow text-[0.65rem] text-mute">Start time · {dateLabel(date).short}</span>
            <span className="data text-[0.65rem] text-mute">dots = lanes free</span>
          </div>
          {!shown ? (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i} className="h-[64px] animate-pulse border border-steel bg-ink" />
              ))}
            </div>
          ) : shown.closed ? (
            <p className="border border-steel p-3 text-sm text-mute">
              Closed that day (all-day event in the calendar). Pick another day.
            </p>
          ) : (
            <div role="radiogroup" aria-label="Start time" className="grid grid-cols-3 gap-2">
              {shown.slots.map((s) => {
                const inSpan = !!start && s.start >= start && s.start < end;
                const lacking = inSpan && s.lanesLeft < lanes;
                const full = s.lanesLeft === 0;
                return (
                  <button
                    key={s.start}
                    type="button"
                    role="radio"
                    aria-checked={s.start === start}
                    aria-label={`${timeLabel(s.start)}, ${s.lanesLeft} of ${BOOKING.lanes} lanes free`}
                    disabled={full}
                    onClick={() => setStart(s.start)}
                    className={`flex flex-col items-start gap-1.5 border p-2.5 text-left transition-colors ${
                      lacking
                        ? "border-red bg-red/10"
                        : s.start === start
                          ? "border-blue bg-ink-3"
                          : inSpan
                            ? "border-blue/60 bg-ink-3/60"
                            : full
                              ? "border-steel/50 text-steel"
                              : "border-steel hover:border-bone/40"
                    }`}
                  >
                    <span className={`data text-sm ${full ? "text-steel line-through" : "text-bone"}`}>
                      {timeLabel(s.start, true)}
                    </span>
                    <span
                      className={`flex items-center gap-2 text-[0.62rem] ${full ? "text-steel" : lacking ? "text-red" : "text-blue"}`}
                    >
                      <LaneDots left={s.lanesLeft} />
                      <span className="data uppercase">{full ? "full" : `${s.lanesLeft} free`}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-[0.65rem] text-mute">Lanes</span>
              <div className="flex border border-steel" role="radiogroup" aria-label="Lanes">
                {Array.from({ length: BOOKING.lanes }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={lanes === n}
                    onClick={() => setLanes(n)}
                    className={`${seg(lanes === n)} flex-1`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-[0.65rem] text-mute">Hours</span>
              <div className="flex items-stretch border border-steel">
                <button
                  type="button"
                  onClick={() => setHours((h) => Math.max(1, Math.min(h, maxHours) - 1))}
                  disabled={hours <= 1}
                  aria-label="One hour less"
                  className="eyebrow px-4 text-bone disabled:opacity-30"
                >
                  −
                </button>
                <span className="data flex flex-1 items-center justify-center border-x border-steel py-2.5 text-bone">
                  {Math.min(hours, maxHours)} h
                </span>
                <button
                  type="button"
                  onClick={() => setHours((h) => Math.min(maxHours, h + 1))}
                  disabled={hours >= maxHours}
                  aria-label="One hour more"
                  className="eyebrow px-4 text-bone disabled:opacity-30"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <p
            className={`border p-3 text-sm ${short ? "border-red/50 bg-red/10 text-bone" : start ? "border-blue/40 text-bone" : "border-steel text-mute"}`}
            aria-live="polite"
          >
            {!start
              ? "Pick a start time."
              : short
                ? `Only ${short.lanesLeft} lane${short.lanesLeft === 1 ? "" : "s"} free at ${timeLabel(short.start)}. Book fewer lanes, fewer hours or another time.`
                : `${lanes} lane${lanes > 1 ? "s" : ""} · ${timeLabel(start)} – ${timeLabel(end)} (${Math.min(hours, maxHours)} h) · free right now`}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Package">
          <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className={field}>
            {LIVE.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatINR(p.price)} per lane-hour
              </option>
            ))}
          </select>
        </Label>
        <Label
          text={
            priceEdit === null
              ? `Price (₹) · ${formatINR(pkg?.price ?? 0)} × ${lanes} lane${lanes > 1 ? "s" : ""} × ${Math.min(hours, maxHours)} h`
              : "Price (₹) · set by hand"
          }
        >
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              required
              value={priceEdit ?? String(autoPrice)}
              onChange={(e) => setPriceEdit(e.target.value)}
              className={`${field} data`}
            />
            {priceEdit !== null && (
              <button
                type="button"
                onClick={() => setPriceEdit(null)}
                className="shrink-0 border border-steel px-3 text-xs text-mute hover:text-bone"
              >
                Auto
              </button>
            )}
          </div>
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
            placeholder="Franchise: … / Walk-in / Phone / Group"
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
                if (v !== "none" && !paid) setPaid(String(Math.round(priceNum) || ""));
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
        disabled={!ready}
        className="h-12 bg-bone font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
      >
        {busy
          ? "Adding…"
          : start
            ? `Add booking · ${dateLabel(date).short}, ${timeLabel(start)}–${timeLabel(end)} · ${lanes} lane${lanes > 1 ? "s" : ""}`
            : "Add booking"}
      </button>
    </form>
  );
}

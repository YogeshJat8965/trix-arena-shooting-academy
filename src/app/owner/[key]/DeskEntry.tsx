"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MonthPicker, monthDays, monthOf } from "@/components/booking/MonthPicker";
import { PACKAGES, formatINR } from "@/content/packages";
import { bookingApi } from "@/lib/booking/api";
import { BOOKING } from "@/lib/booking/config";
import { CUSTOM_PACKAGE, normalisePhone } from "@/lib/booking/schema";
import { addDays, dateLabel, istNow, slotEnd, timeLabel } from "@/lib/booking/slots";
import type { DayAvailability } from "@/lib/booking/types";
import type { OwnerBooking } from "@/server/booking/service";
import { OwnerApiError, ownerPost } from "./ownerApi";

type DaySlots = { date: string; closed: boolean; slots: { start: string; lanesLeft: number }[] };
type PaidVia = "none" | "cash" | "online";

const LIVE = PACKAGES.filter((p) => p.active);
const MAX_RUPEES = 1_000_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const field =
  "w-full border border-steel bg-ink px-3 py-2.5 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none";
const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
/** Rupee fields take digits only (no letters, signs, decimals or "e"). */
const digits = (raw: string) =>
  raw
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 7);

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
    <span className="flex gap-[3px]" aria-hidden>
      {Array.from({ length: BOOKING.lanes }, (_, i) => (
        <span
          key={i}
          className={`size-[5px] rounded-full ${i < left ? "bg-current" : "border border-current opacity-40"}`}
        />
      ))}
    </span>
  );
}

function RupeeInput({
  value,
  onChange,
  label,
  readOnly,
}: {
  value: string;
  onChange?: (v: string) => void;
  label: string;
  readOnly?: boolean;
}) {
  return (
    <div className="flex items-stretch border border-steel bg-ink focus-within:border-blue">
      <span className="data flex items-center border-r border-steel px-3 text-mute">₹</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        aria-label={label}
        readOnly={readOnly}
        value={value}
        onChange={(e) => onChange?.(digits(e.target.value))}
        placeholder="0"
        className={`data w-full bg-transparent px-3 py-2.5 text-bone placeholder:text-mute/60 focus:outline-none ${readOnly ? "opacity-70" : ""}`}
      />
    </div>
  );
}

/**
 * A booking added by hand on the owner page (walk-in, phone, franchise, a group): a day
 * from the calendar, then the hours clicked on the grid (one or several, next to each
 * other: 1 PM + 2 PM + 3 PM = 1–4 PM), how many lanes, a site package or (owner) a name
 * of their own, the price and what's paid now. Every chosen hour must have the lanes free;
 * the server checks again when saving. Like a website booking, it takes the lanes, goes
 * into the calendar and emails the customer their confirmation and the owner an alert.
 */
export function DeskEntry({
  ownerKey,
  lockPrice = false,
  onDone,
  onCancel,
  onLoggedOut,
}: {
  ownerKey: string;
  /** Receptionists book a site package at its price (discounts and custom packages are the owner's call). */
  lockPrice?: boolean;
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
  /** The chosen hours (slot starts), in order and next to each other. */
  const [picked, setPicked] = useState<string[]>([]);
  const [pickNote, setPickNote] = useState<string | null>(null);
  const [lanes, setLanes] = useState(1);
  const [packageId, setPackageId] = useState(LIVE[0]?.id ?? "");
  const custom = packageId === CUSTOM_PACKAGE;
  const pkg = useMemo(() => LIVE.find((p) => p.id === packageId), [packageId]);
  const [customName, setCustomName] = useState("");
  const [priceEdit, setPriceEdit] = useState<string | null>(null); // null = automatic (package price)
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
  // one id per booking attempt: a retry after a dropped connection can't add it twice
  const [requestId, setRequestId] = useState(newRequestId);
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
  const starts = useMemo(() => shown?.slots.map((s) => s.start) ?? [], [shown]);
  const hours = picked.length;
  const start = picked[0] ?? "";
  const end = picked.length ? slotEnd(picked[picked.length - 1]) : "";
  const span = shown ? shown.slots.filter((s) => picked.includes(s.start)) : [];
  const short = span.find((s) => s.lanesLeft < lanes);

  const autoPrice = custom ? null : (pkg?.price ?? 0) * lanes * Math.max(hours, 1);
  const priceText = lockPrice ? String(autoPrice ?? 0) : (priceEdit ?? (autoPrice === null ? "" : String(autoPrice)));
  const priceNum = priceText === "" ? NaN : Number(priceText);
  const paidNum = paidVia === "none" ? 0 : paid === "" ? NaN : Number(paid);
  const due = Number.isFinite(priceNum) && Number.isFinite(paidNum) ? Math.max(0, priceNum - paidNum) : 0;
  const phoneDigits = normalisePhone(phone);

  /** The first thing stopping the booking, in the order the form reads. */
  const issue = !shown
    ? "Loading the day…"
    : shown.closed
      ? "The range is closed that day. Pick another day."
      : !picked.length
        ? "Pick the hours: click each hour on the grid."
        : short
          ? `Only ${short.lanesLeft} lane${short.lanesLeft === 1 ? "" : "s"} free at ${timeLabel(short.start)}. Book fewer lanes or other hours.`
          : custom && customName.trim().length < 2
            ? "Type the package name."
            : !Number.isFinite(priceNum)
              ? "Enter the price (numbers only)."
              : priceNum > MAX_RUPEES
                ? "That price is too high. Check it."
                : name.trim().length < 2
                  ? "Enter the customer's name."
                  : !EMAIL.test(email.trim())
                    ? "Enter the customer's email: their confirmation goes there."
                    : phone.trim() && !/^[6-9]\d{9}$/.test(phoneDigits)
                      ? "Mobile: a 10-digit Indian number, or leave it empty."
                      : paidVia !== "none" && !(paidNum > 0)
                        ? "Enter the amount paid, or pick Not paid."
                        : paidNum > priceNum
                          ? "Paid can't be more than the price."
                          : null;

  const pickDay = (d: string) => {
    setDate(d);
    setPicked([]);
    setPickNote(null);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      times.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };

  /**
   * Click an hour: add it (hours in between come along, so it stays one block), or remove
   * the first / last one. A middle hour can't go on its own (that would split the booking).
   */
  const toggleHour = (s: string) => {
    const cur = picked;
    let next = cur;
    let hint: string | null = null;
    if (!cur.length) next = [s];
    else if (cur.includes(s)) {
      if (cur.length === 1) next = [];
      else if (s === cur[0]) next = cur.slice(1);
      else if (s === cur[cur.length - 1]) next = cur.slice(0, -1);
      else hint = "One booking is one block of hours. To shorten it, click the first or last hour (or Clear).";
    } else {
      const lo = Math.min(starts.indexOf(cur[0]), starts.indexOf(s));
      const hi = Math.max(starts.indexOf(cur[cur.length - 1]), starts.indexOf(s));
      next = starts.slice(lo, hi + 1);
      if (next.length > cur.length + 1)
        hint = "The hours in between were added too: one booking is one block of hours.";
    }
    setPicked(next);
    setPickNote(hint);
  };

  const choosePackage = (id: string) => {
    setPackageId(id);
    setPriceEdit(id === CUSTOM_PACKAGE ? "" : null); // a custom package has no list price
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (issue || busy) return;
    setBusy(true);
    setError(null);
    try {
      const b = await ownerPost<OwnerBooking>("/api/owner/create", {
        key: ownerKey,
        requestId,
        packageId,
        packageName: custom ? customName.trim() : undefined,
        date,
        start,
        lanes,
        hours,
        name: name.trim(),
        phone,
        email: email.trim(),
        blueName: pkg?.format === "duo" ? blueName : undefined,
        redName: pkg?.format === "duo" ? redName : undefined,
        note,
        price: priceNum,
        paid: paidVia === "none" ? 0 : paidNum,
        paidVia: paidVia === "none" ? null : paidVia,
      });
      onDone(b);
    } catch (err) {
      if (err instanceof OwnerApiError && err.code === "unauthorized") return onLoggedOut();
      setError(err instanceof Error ? err.message : "Couldn't add the booking.");
      // the server answered "no": nothing was saved, so the next try is a new attempt
      if (err instanceof OwnerApiError && err.code !== "network") setRequestId(newRequestId());
      setBusy(false);
      // lanes may have changed meanwhile: reload the day
      ownerPost<DaySlots>("/api/owner/slots", { key: ownerKey, date }).then(setDay, () => undefined);
    }
  };

  const laneWord = `${lanes} lane${lanes > 1 ? "s" : ""}`;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6 border border-blue/40 bg-ink-2 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-blue">New booking</p>
          <p className="mt-1 text-sm text-mute">
            Walk-in, phone, franchise or a group. Takes the lanes on the website, goes into the calendar, and emails the
            customer their confirmation (and you an alert), like an online booking.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-mute underline underline-offset-4 hover:text-bone"
        >
          Close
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

        {/* hours and lanes */}
        <div ref={times} className="flex scroll-mt-4 flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="eyebrow text-[0.65rem] text-mute">Hours · {dateLabel(date).short}</span>
            <span className="data text-[0.65rem] text-mute">click hours · dots = lanes free</span>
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
            <div role="group" aria-label="Hours" className="grid grid-cols-3 gap-2">
              {shown.slots.map((s) => {
                const on = picked.includes(s.start);
                const lacking = on && s.lanesLeft < lanes;
                const full = s.lanesLeft === 0;
                return (
                  <button
                    key={s.start}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${timeLabel(s.start)}, ${s.lanesLeft} of ${BOOKING.lanes} lanes free`}
                    disabled={full && !on}
                    onClick={() => toggleHour(s.start)}
                    className={`relative flex flex-col items-start gap-1.5 border p-2.5 text-left transition-colors ${
                      lacking
                        ? "border-red bg-red/10"
                        : on
                          ? "border-blue bg-blue/15"
                          : full
                            ? "border-steel/50 text-steel"
                            : "border-steel hover:border-bone/40"
                    }`}
                  >
                    <span className={`data text-sm ${full && !on ? "text-steel line-through" : "text-bone"}`}>
                      {timeLabel(s.start, true)}
                    </span>
                    <span
                      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.62rem] ${full ? "text-steel" : lacking ? "text-red" : "text-blue"}`}
                    >
                      <LaneDots left={s.lanesLeft} />
                      <span className="data whitespace-nowrap uppercase">{full ? "full" : `${s.lanesLeft} free`}</span>
                    </span>
                    {on && (
                      <span
                        aria-hidden
                        className={`absolute top-1.5 right-1.5 grid size-4 place-items-center text-[0.6rem] font-bold text-ink ${lacking ? "bg-red" : "bg-blue"}`}
                      >
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {pickNote && <p className="text-xs text-mute">{pickNote}</p>}

          <div className="flex flex-col gap-1.5">
            <span className="eyebrow text-[0.65rem] text-mute">Lanes</span>
            <div className="grid grid-cols-7 border border-steel" role="radiogroup" aria-label="Lanes">
              {Array.from({ length: BOOKING.lanes }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={lanes === n}
                  onClick={() => setLanes(n)}
                  className={`eyebrow py-2.5 transition-colors ${lanes === n ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`flex items-start justify-between gap-3 border p-3 text-sm ${short ? "border-red/50 bg-red/10 text-bone" : picked.length ? "border-blue/40 text-bone" : "border-steel text-mute"}`}
            aria-live="polite"
          >
            <span>
              {!picked.length
                ? "Click the hours on the grid: one, or several next to each other."
                : short
                  ? `Only ${short.lanesLeft} lane${short.lanesLeft === 1 ? "" : "s"} free at ${timeLabel(short.start)}. Book fewer lanes or other hours.`
                  : `${laneWord} · ${timeLabel(start)} – ${timeLabel(end)} (${hours} h) · free right now`}
            </span>
            {picked.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPicked([]);
                  setPickNote(null);
                }}
                className="shrink-0 text-xs text-mute underline underline-offset-4 hover:text-bone"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Package">
          <select value={packageId} onChange={(e) => choosePackage(e.target.value)} className={field}>
            {LIVE.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatINR(p.price)} per lane-hour
              </option>
            ))}
            {!lockPrice && <option value={CUSTOM_PACKAGE}>Other: type a name…</option>}
          </select>
        </Label>
        {custom ? (
          <Label text="Package name">
            <input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              maxLength={40}
              placeholder="Birthday party, School group, Corporate…"
              className={field}
            />
          </Label>
        ) : (
          <span className="hidden sm:block" />
        )}
        {lockPrice ? (
          <Label text="Price · package price, set by the owner">
            <RupeeInput value={priceText} readOnly label="Price in rupees" />
            <span className="text-xs text-mute">
              {formatINR(pkg?.price ?? 0)} × {laneWord} × {Math.max(hours, 1)} h. For a discount or franchise rate, ask
              the owner.
            </span>
          </Label>
        ) : (
          <Label
            text={
              custom
                ? "Price · total for this booking"
                : priceEdit === null
                  ? `Price · ${formatINR(pkg?.price ?? 0)} × ${laneWord} × ${Math.max(hours, 1)} h`
                  : "Price · set by hand"
            }
          >
            <div className="flex gap-2">
              <div className="flex-1">
                <RupeeInput value={priceText} onChange={setPriceEdit} label="Price in rupees" />
              </div>
              {!custom && priceEdit !== null && (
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
        )}
        <Label text="Name">
          <input
            required
            minLength={2}
            maxLength={60}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={field}
          />
        </Label>
        <Label text="Email · the confirmation goes here">
          <input
            type="email"
            inputMode="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={field}
          />
        </Label>
        <Label text="Mobile (optional)">
          <input
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={16}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
            placeholder="98765 43210"
            className={field}
          />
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
                if (v !== "none" && !paid && Number.isFinite(priceNum) && priceNum > 0) setPaid(String(priceNum));
              }}
              className={`eyebrow py-3 ${paidVia === v ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {paidVia !== "none" && (
          <Label text={`Amount paid by ${paidVia === "cash" ? "cash" : "online (UPI / QR / card)"}`}>
            <RupeeInput value={paid} onChange={setPaid} label="Amount paid in rupees" />
          </Label>
        )}
        <p className="data text-sm text-mute">
          Price {formatINR(Number.isFinite(priceNum) ? priceNum : 0)} · paid{" "}
          {formatINR(Number.isFinite(paidNum) ? paidNum : 0)} ·{" "}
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

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={!!issue || busy}
          className="min-h-12 bg-bone px-4 py-3 font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
        >
          {busy
            ? "Adding…"
            : picked.length
              ? `Add booking · ${dateLabel(date).short}, ${timeLabel(start)}–${timeLabel(end)} · ${laneWord}`
              : "Add booking"}
        </button>
        <p className={`text-xs ${issue ? "text-mute" : "text-[#25d366]"}`} aria-live="polite">
          {issue ?? `Ready. ${email.trim()} gets the confirmation; you get an alert.`}
        </p>
      </div>
    </form>
  );
}

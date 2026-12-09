import { useEffect, useMemo, useRef, useState } from "react";
import { bookingApi } from "@/lib/booking/api";
import { BOOKING } from "@/lib/booking/config";
import { fitAt, fittingStarts, spanOf, type NoFit, type Plan } from "@/lib/booking/plan";
import { addDays, dateLabel, istNow, timeLabel } from "@/lib/booking/slots";
import type { DayAvailability } from "@/lib/booking/types";
import { MonthPicker, monthDays, monthOf } from "./MonthPicker";

const STATUS_TEXT = { open: "lanes free", few: "last lane", full: "Full", past: "Passed" } as const;

function Lanes({ left }: { left: number }) {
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
 * Step 2: the quick date strip (next 14 days), a month calendar for any day up to a year
 * ahead (loaded a month at a time), then one-hour slots with lanes left. A booking takes a
 * lane per shooter (`plan`: a duo 2, a group its people, in batches when there are more
 * than the lanes), so a time is open only if that many lanes are free for every hour it
 * covers; a time that's too full says so when tapped (`onShort`). The flow refreshes the
 * strip while this is on screen (`freshKey` goes up each time); an open month is re-read
 * with it, and a chosen time that no longer fits is handed back (`onTaken`).
 */
export function StepSlot({
  days,
  date,
  start,
  onDate,
  onStart,
  today,
  freshKey = 0,
  onTaken,
  plan = { people: 1, lanes: 1, hours: 1 },
  onShort,
}: {
  days: DayAvailability[] | null;
  date?: string;
  start?: string;
  onDate: (d: string) => void;
  onStart: (s: string) => void;
  today?: string;
  /** Goes up each time the flow re-read availability. */
  freshKey?: number;
  /** The chosen time doesn't fit any more (filled up, closed, or the group grew). */
  onTaken?: (start: string, why: NoFit) => void;
  /** Lanes per hour and hours this booking needs. */
  plan?: Plan;
  /** A time that's open but too full for this booking was tapped. */
  onShort?: (start: string, why: NoFit) => void;
}) {
  const todayStr = today ?? istNow(new Date()).date;
  const last = addDays(todayStr, BOOKING.daysAhead - 1);
  const strip = useMemo(() => new Map((days ?? []).map((d) => [d.date, d])), [days]);
  const [cache, setCache] = useState<Record<string, DayAvailability>>({});
  const dayOf = (d: string) => strip.get(d) ?? cache[d];
  const stripLast = days?.at(-1)?.date;
  const far = !!date && !!stripLast && date > stripLast;
  const [openPref, setOpen] = useState(false);
  const open = openPref || far;
  const [month, setMonth] = useState(() => monthOf(date ?? todayStr));
  const [loadError, setLoadError] = useState<string | null>(null);
  const times = useRef<HTMLDivElement>(null);
  const day = date ? dayOf(date) : undefined;
  const lastLabel = `${dateLabel(last).day} ${dateLabel(last).month} ${last.slice(0, 4)}`;

  /** A day picked from the calendar: its times are below it, so bring them into view. */
  const pickFromCalendar = (d: string) => {
    onDate(d);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      times.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };
  const { lanes: needLanes, hours: needHours } = plan;
  const need = { lanes: needLanes, hours: needHours };
  /** Start times on a day where this booking fits. */
  const freeOn = (d: DayAvailability) => fittingStarts(d, need);
  const span = start ? spanOf(start, needHours) : null;

  // the calendar's month: fetch the days we don't have yet (one request per month), and
  // fetch it again when the flow refreshed (so a later day's lanes stay current too)
  const monthFresh = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!open) return;
    const all = monthDays(month);
    const want = all.filter((d) => d >= todayStr && d <= last);
    const stale = (monthFresh.current[month] ?? 0) !== freshKey;
    if (!want.length || (!stale && want.every((d) => strip.has(d) || cache[d]))) return;
    monthFresh.current[month] = freshKey;
    let live = true;
    bookingApi.availability({ from: want[0], days: want.length }).then(
      (res) => {
        if (!live) return;
        setCache((c) => {
          const next = { ...c };
          for (const d of res) next[d.date] = d;
          return next;
        });
        setLoadError(null);
      },
      () => live && setLoadError("Couldn't load that month. Check your connection and try again."),
    );
    return () => {
      live = false;
    };
  }, [open, month, todayStr, last, strip, cache, freshKey]);

  // the chosen time stopped fitting (booked by someone else, its booking window closed, or
  // the group got bigger than it has room for)
  useEffect(() => {
    if (!start || !day) return;
    const fit = fitAt(day, start, { lanes: needLanes, hours: needHours });
    if (!fit.ok) onTaken?.(start, fit);
  }, [day, start, needLanes, needHours, onTaken]);

  return (
    <div className="flex flex-col gap-7">
      <div>
        <span className="eyebrow text-mute">Pick a day</span>
        <div
          role="radiogroup"
          aria-label="Day"
          data-lenis-prevent
          className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:thin] sm:-mx-7 sm:px-7"
        >
          {(days ?? Array.from({ length: 7 }, () => null)).map((d, i) => {
            if (!d)
              return <span key={i} className="h-[86px] w-[68px] shrink-0 animate-pulse border border-steel bg-ink-2" />;
            const l = dateLabel(d.date);
            const on = d.date === date;
            const free = freeOn(d);
            const dead = d.closed || free === 0;
            const rel = d.date === today ? "Today" : i === 1 && days?.[0].date === today ? "Tmrw" : l.weekday;
            return (
              <button
                key={d.date}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${l.long}${dead ? ", fully booked" : `, ${free} times free`}`}
                disabled={dead}
                onClick={() => onDate(d.date)}
                className={`flex w-[68px] shrink-0 flex-col items-center gap-1 border py-2.5 transition-colors ${
                  on
                    ? "border-red bg-ink-3 text-bone"
                    : dead
                      ? "border-steel/50 text-steel line-through"
                      : "border-steel text-bone hover:border-bone/40"
                }`}
              >
                <span className={`eyebrow text-[0.6rem] ${on ? "text-red" : "text-mute"}`}>{rel}</span>
                <span className="font-display text-3xl leading-none font-extrabold">{l.day}</span>
                <span className="data text-[0.6rem] text-mute uppercase">{l.month}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="-mt-3 flex flex-col gap-3">
        {!far && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex items-center justify-between gap-3 border border-dashed border-steel px-4 py-3 text-left text-sm text-bone transition-colors hover:border-bone/50"
          >
            <span>{open ? "Hide the calendar" : "Later date? Open the calendar"}</span>
            <span className="data text-[0.65rem] text-mute uppercase">Up to {lastLabel}</span>
          </button>
        )}
        {open && (
          <MonthPicker
            month={month}
            today={todayStr}
            last={last}
            selected={date}
            dayOf={dayOf}
            freeOn={freeOn}
            onMonth={setMonth}
            onPick={pickFromCalendar}
          />
        )}
        {loadError && (
          <p role="alert" className="border border-red/40 bg-red/10 p-3 text-sm text-bone">
            {loadError}
          </p>
        )}
      </div>

      <div ref={times} className="scroll-mt-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="eyebrow text-mute">Pick a time{date ? ` · ${dateLabel(date).short}` : ""}</span>
          <span className="data shrink-0 text-right text-[0.65rem] whitespace-nowrap text-mute">
            {needLanes > 1 || needHours > 1
              ? `needs ${needLanes} lanes${needHours > 1 ? ` × ${needHours} h` : ""}`
              : `1 hour · ${BOOKING.lanes} lanes`}
          </span>
        </div>
        {!day ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="h-[72px] animate-pulse border border-steel bg-ink-2" />
            ))}
          </div>
        ) : (
          <div role="radiogroup" aria-label="Time" className="mt-3 grid grid-cols-3 gap-2">
            {day.slots.map((s) => {
              const on = s.start === start;
              const dead = s.status === "full" || s.status === "past";
              const fit = dead ? null : fitAt(day, s.start, need);
              // open, but not enough lanes for this booking (in this hour or a later one)
              const short = fit && !fit.ok ? fit : null;
              // a group in batches: the later hours of the chosen time
              const inSpan = !on && !!span && span.starts.includes(s.start);
              const shortText = !short
                ? ""
                : short.why === "short"
                  ? short.at === s.start
                    ? `${s.lanesLeft} left · need ${needLanes}`
                    : `${timeLabel(short.at, true)} too full`
                  : "too late";
              return (
                <button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-disabled={short ? true : undefined}
                  aria-label={`${timeLabel(s.start)}, ${
                    dead
                      ? STATUS_TEXT[s.status]
                      : `${s.lanesLeft} of ${BOOKING.lanes} lanes free${short ? `, not enough for this booking` : ""}`
                  }`}
                  disabled={dead}
                  onClick={() => (short ? onShort?.(s.start, short) : onStart(s.start))}
                  className={`flex flex-col items-start gap-2 border p-3 text-left transition-colors ${
                    on
                      ? "border-red bg-ink-3"
                      : inSpan
                        ? "border-red/50 bg-ink-3/60"
                        : dead
                          ? "border-steel/50 text-steel"
                          : short
                            ? "border-steel/50"
                            : "border-steel hover:border-bone/40"
                  }`}
                >
                  <span
                    className={`data text-base ${dead ? "text-steel line-through" : short ? "text-mute" : "text-bone"}`}
                  >
                    {timeLabel(s.start, true)}
                  </span>
                  <span
                    className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.65rem] ${
                      dead || short ? "text-steel" : s.status === "few" ? "text-red" : "text-blue"
                    }`}
                  >
                    <Lanes left={s.lanesLeft} />
                    <span className={`data uppercase ${short ? "text-mute" : "whitespace-nowrap"}`}>
                      {dead
                        ? STATUS_TEXT[s.status]
                        : short
                          ? shortText
                          : inSpan
                            ? "next batch"
                            : s.status === "few"
                              ? "1 left"
                              : `${s.lanesLeft} left`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <p className="mt-4 text-xs text-mute">Arrive 10 minutes early for the safety briefing.</p>
      </div>
    </div>
  );
}

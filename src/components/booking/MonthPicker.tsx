import { dateLabel } from "@/lib/booking/slots";
import type { DayAvailability } from "@/lib/booking/types";

/** "2027-03" helpers (calendar months, no time zones involved). */
export const monthOf = (date: string) => date.slice(0, 7);
export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function monthDays(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
}
const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
};
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/**
 * A month of days to pick from, up to a year ahead. Each day shows whether lanes are
 * free (blue dot), nearly gone (red dot) or not bookable (struck through); days still
 * loading pulse. Months are fetched one at a time by the parent (StepSlot).
 */
export function MonthPicker({
  month,
  today,
  last,
  selected,
  dayOf,
  onMonth,
  onPick,
  pickAny = false,
  freeOn,
}: {
  /** Start times on a day that fit the booking (default: times with any lane free). */
  freeOn?: (d: DayAvailability) => number;
  /** Owner page: every day in range stays pickable (a walk-in on a "full" today, say). */
  pickAny?: boolean;
  month: string;
  today: string;
  last: string;
  selected?: string;
  dayOf: (date: string) => DayAvailability | undefined;
  onMonth: (ym: string) => void;
  onPick: (date: string) => void;
}) {
  const days = monthDays(month);
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const canPrev = month > monthOf(today);
  const canNext = month < monthOf(last);

  return (
    <div className="border border-steel bg-ink-2 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onMonth(addMonths(month, -1))}
          disabled={!canPrev}
          aria-label="Previous month"
          className="inline-flex size-10 items-center justify-center border border-steel text-bone disabled:opacity-30"
        >
          ‹
        </button>
        <p className="eyebrow text-bone" aria-live="polite">
          {monthName(month)}
        </p>
        <button
          type="button"
          onClick={() => onMonth(addMonths(month, 1))}
          disabled={!canNext}
          aria-label="Next month"
          className="inline-flex size-10 items-center justify-center border border-steel text-bone disabled:opacity-30"
        >
          ›
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center" aria-hidden>
        {WEEK.map((w) => (
          <span key={w} className="eyebrow text-[0.6rem] text-mute">
            {w}
          </span>
        ))}
      </div>
      <div role="radiogroup" aria-label={`Day in ${monthName(month)}`} className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead${i}`} />
        ))}
        {days.map((date) => {
          const n = Number(date.slice(8));
          const inRange = date >= today && date <= last;
          if (!inRange)
            return (
              <span key={date} className="flex aspect-square items-center justify-center text-sm text-steel/60">
                {n}
              </span>
            );
          const d = dayOf(date);
          if (!d && !pickAny)
            return (
              <span
                key={date}
                className="flex aspect-square animate-pulse items-center justify-center border border-steel/50 bg-ink-3 text-sm text-mute"
              >
                {n}
              </span>
            );
          const free =
            !d || d.closed
              ? 0
              : freeOn
                ? freeOn(d)
                : d.slots.filter((s) => s.status === "open" || s.status === "few").length;
          const lanes =
            !d || d.closed ? 0 : d.slots.reduce((sum, s) => sum + (s.status === "past" ? 0 : s.lanesLeft), 0);
          const dead = free === 0 && !pickAny;
          const showDot = d && free > 0;
          const few = !dead && free <= 2;
          const on = date === selected;
          const l = dateLabel(date);
          return (
            <button
              key={date}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${l.long}${d?.closed ? ", closed" : free === 0 ? ", no open slots" : `, ${free} slots free`}`}
              disabled={dead}
              onClick={() => onPick(date)}
              title={d?.closed ? "Closed" : free === 0 ? "No open slots" : `${free} slots · ${lanes} lanes free`}
              className={`relative flex aspect-square flex-col items-center justify-center border text-sm transition-colors ${
                on
                  ? "border-red bg-ink-3 text-bone"
                  : dead || (pickAny && d?.closed)
                    ? "border-transparent text-steel line-through"
                    : "border-steel/60 text-bone hover:border-bone/50"
              }`}
            >
              <span className={`data ${date === today ? "underline underline-offset-4" : ""}`}>{n}</span>
              {showDot && (
                <span className={`absolute bottom-1.5 size-1 rounded-full ${few ? "bg-red" : "bg-blue"}`} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.65rem] text-mute">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-blue" /> lanes free
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-red" /> filling up
        </span>
        <span className="line-through">12</span> full / closed
      </p>
    </div>
  );
}

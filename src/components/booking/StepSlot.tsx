import { BOOKING } from "@/lib/booking/config";
import { dateLabel, timeLabel } from "@/lib/booking/slots";
import type { DayAvailability } from "@/lib/booking/types";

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

/** Step 2: date strip (next 14 days) + one-hour slots with lanes left. */
export function StepSlot({
  days,
  date,
  start,
  onDate,
  onStart,
  today,
}: {
  days: DayAvailability[] | null;
  date?: string;
  start?: string;
  onDate: (d: string) => void;
  onStart: (s: string) => void;
  today?: string;
}) {
  const day = days?.find((d) => d.date === date);
  const freeOn = (d: DayAvailability) => d.slots.filter((s) => s.status === "open" || s.status === "few").length;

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
                aria-label={`${l.long}${dead ? ", fully booked" : `, ${free} slots free`}`}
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

      <div>
        <div className="flex items-baseline justify-between gap-4">
          <span className="eyebrow text-mute">Pick a time</span>
          <span className="data text-[0.65rem] text-mute">1 hour · {BOOKING.lanes} lanes</span>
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
              return (
                <button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`${timeLabel(s.start)}, ${dead ? STATUS_TEXT[s.status] : `${s.lanesLeft} of ${BOOKING.lanes} lanes free`}`}
                  disabled={dead}
                  onClick={() => onStart(s.start)}
                  className={`flex flex-col items-start gap-2 border p-3 text-left transition-colors ${
                    on
                      ? "border-red bg-ink-3"
                      : dead
                        ? "border-steel/50 text-steel"
                        : "border-steel hover:border-bone/40"
                  }`}
                >
                  <span className={`data text-base ${dead ? "text-steel line-through" : "text-bone"}`}>
                    {timeLabel(s.start, true)}
                  </span>
                  <span
                    className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.65rem] ${
                      dead ? "text-steel" : s.status === "few" ? "text-red" : "text-blue"
                    }`}
                  >
                    <Lanes left={s.lanesLeft} />
                    <span className="data whitespace-nowrap uppercase">
                      {dead ? STATUS_TEXT[s.status] : s.status === "few" ? "1 left" : `${s.lanesLeft} left`}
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

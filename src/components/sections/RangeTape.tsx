import { Pellet } from "@/components/brand/Pellet";
import { MARQUEE } from "@/content/copy";

function Run({ outline }: { outline?: boolean }) {
  return (
    <span className="flex shrink-0 items-center">
      {MARQUEE.map((m) => (
        <span key={m} className="flex items-center">
          <span
            className={`font-display px-6 text-[clamp(1.6rem,3.2vw,2.75rem)] leading-none font-extrabold whitespace-nowrap uppercase sm:px-8 ${
              outline ? "text-transparent [-webkit-text-stroke:1px_var(--color-bone)]" : ""
            }`}
          >
            {m}
          </span>
          <Pellet className={`h-3 w-auto shrink-0 ${outline ? "text-red" : "text-ink"}`} />
        </span>
      ))}
    </span>
  );
}

/**
 * Two lengths of range tape crossing the page: a red one with the poster lines, and a
 * dark one behind it running the other way in outline. Hover pauses; reduced motion stops.
 */
export function RangeTape() {
  return (
    <div className="group relative overflow-hidden bg-linear-to-b from-ink-0 to-ink py-14 sm:py-20">
      <div aria-hidden className="relative -mx-6 rotate-[1.4deg] border-y border-steel bg-ink-2 py-3.5 text-bone">
        <div className="marquee marquee-reverse flex w-max" style={{ "--marquee-speed": "64s" } as React.CSSProperties}>
          <Run outline />
          <Run outline />
        </div>
      </div>
      <div
        aria-hidden
        className="relative -mx-6 -mt-7 rotate-[-2.2deg] bg-red-cta py-4 text-white shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)] sm:-mt-9"
      >
        <div className="marquee flex w-max">
          <Run />
          <Run />
        </div>
      </div>
      <ul className="sr-only">
        {MARQUEE.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

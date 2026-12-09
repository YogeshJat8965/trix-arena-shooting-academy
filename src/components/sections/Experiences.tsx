import { LaneMarker } from "@/components/brand/LaneMarker";
import { LightStrips } from "@/components/brand/LightStrips";
import { TargetRings } from "@/components/brand/TargetRings";
import { ShieldIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { EXPERIENCES } from "@/content/copy";
import { INCLUDED, PACKAGES } from "@/content/packages";
import { SwipeHint } from "@/components/ui/SwipeHint";
import { PackageCard } from "./PackageCard";

// Seasonal packages are switched on in content/packages.ts (active + window). The page is
// static, so the window is applied at build time, not per request.
const LIVE = PACKAGES.filter((p) => p.active);

/** Lane 01: the experiences as range tickets (an odd last one spans both columns on desktop). */
export function Experiences() {
  return (
    <Reveal as="section" id="experiences" className="relative overflow-hidden bg-ink py-16 sm:py-32">
      <TargetRings className="pointer-events-none absolute -top-[12%] -right-[30%] w-[85vw] max-w-none text-bone/[0.045]" />
      <LightStrips />
      <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        <div data-reveal="up">
          <LaneMarker lane={EXPERIENCES.lane} label={EXPERIENCES.label} />
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <h2 className="font-display text-display font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {EXPERIENCES.title}
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block text-mute">
                {EXPERIENCES.titleMuted}
              </span>
            </span>
          </h2>
          <div data-reveal="up" className="flex flex-col gap-5">
            <p className="text-lead text-bone/85">{EXPERIENCES.intro}</p>
            <div>
              <span className="eyebrow text-mute">{EXPERIENCES.includedLabel}</span>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {INCLUDED.map((item) => (
                  <li key={item} className="inline-flex items-center gap-2 text-sm text-bone">
                    <ShieldIcon className="size-4 text-red" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* phones: swipeable row with a peek of the next ticket; desktop: 2 × 2 */}
        <div
          className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-8 lg:overflow-visible lg:px-0 lg:pb-0"
          tabIndex={0}
          aria-label="Experiences. Swipe for more on small screens."
        >
          {LIVE.map((p, i) => {
            const wide = LIVE.length % 2 === 1 && i === LIVE.length - 1;
            return (
              <div
                key={p.id}
                data-reveal="card"
                className={`w-[86vw] max-w-[560px] shrink-0 snap-center sm:w-[70vw] lg:w-auto lg:max-w-none ${wide ? "lg:col-span-2" : ""}`}
              >
                <PackageCard p={p} wide={wide} />
              </div>
            );
          })}
        </div>
        <SwipeHint count={LIVE.length} className="mt-2" />

        <p data-reveal="up" className="data mt-8 text-xs text-mute">
          {EXPERIENCES.duoNote} {EXPERIENCES.sessionNote}
        </p>
      </div>
    </Reveal>
  );
}

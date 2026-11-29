import { GUN_DRAWINGS } from "@/components/brand/gun-drawings";
import { LaneMarker } from "@/components/brand/LaneMarker";
import { Reveal } from "@/components/ui/Reveal";
import { ARSENAL } from "@/content/copy";
import { GUNS, LINEUP, type GunId } from "@/content/guns";
import { PACKAGES } from "@/content/packages";
import { ArsenalTrack } from "./ArsenalTrack";

const LIVE = PACKAGES.filter((p) => p.active);
const pad = (n: number) => String(n).padStart(2, "0");

/** Hand-drawn gun art (inline, so its linework can draw on) with spec callouts. */
function GunFigure({ id, className = "" }: { id: GunId; className?: string }) {
  const gun = GUNS[id];
  const { box, art } = GUN_DRAWINGS[id];
  return (
    <figure className={`relative ${className}`} style={{ aspectRatio: `${box[2]} / ${box[3]}` }}>
      <svg
        viewBox={box.join(" ")}
        role="img"
        aria-label={`${gun.maker} ${gun.name}`}
        className="absolute inset-0 h-full w-full overflow-visible text-blue"
      >
        {art(`gun-${id}`)}
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible text-blue/70"
      >
        {gun.callouts.map((c) => (
          <line
            key={c.label}
            data-callout-line
            x1={c.x}
            y1={c.y}
            x2={c.lx}
            y2={c.ly}
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {gun.callouts.map((c) => (
        <span key={c.label} aria-hidden>
          <span
            data-callout-dot
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue bg-ink-0"
            style={{ left: `${c.x}%`, top: `${c.y}%` }}
          />
          <span
            data-callout-label
            className={`eyebrow absolute -translate-x-1/2 border border-blue/40 bg-ink-0/85 px-2 py-1 text-[0.65rem] whitespace-nowrap text-blue ${
              c.ly < 50 ? "-translate-y-full" : ""
            }`}
            style={{ left: `${c.lx}%`, top: `${c.ly}%` }}
          >
            {c.label}
          </span>
        </span>
      ))}
    </figure>
  );
}

function Panel({ slot, index, total }: { slot: GunId | readonly GunId[]; index: number; total: number }) {
  const ids = (Array.isArray(slot) ? slot : [slot]) as GunId[];
  const main = GUNS[ids[0]];
  const pair = ids.length > 1;
  const pellets = LIVE.map((p) => ({ name: p.name, n: p.loadout.find((l) => l.guns.includes(ids[0]))?.pellets }));
  return (
    <article
      data-panel
      // one gun per screen on desktop (the track snaps panel to panel)
      className="relative flex w-full flex-col justify-center lg:h-full lg:w-screen lg:shrink-0"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-2 right-2 font-stencil text-[20vw] leading-none font-extrabold text-transparent [-webkit-text-stroke:1px_rgb(236_232_225/0.07)] lg:top-[9%] lg:right-[max(2.5rem,calc((100vw-1440px)/2+2.5rem))] lg:text-[11vw]"
      >
        {pad(index + 1)}
      </span>
      <div className="relative grid items-center gap-4 sm:gap-8 lg:mx-auto lg:w-full lg:max-w-[1440px] lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.65fr)] lg:gap-16 lg:px-10">
        <div className="order-2 flex flex-col gap-2 sm:gap-4 lg:order-1">
          <span className="eyebrow text-red">
            {main.role}{" "}
            <span className="text-mute">
              · {pad(index + 1)}/{pad(total)}
            </span>
          </span>
          <div>
            <span className="eyebrow text-mute">{pair ? "Mouser · pick one" : main.maker}</span>
            <h3 className="font-display mt-1 text-[clamp(2rem,4vw,4.25rem)] leading-[0.88] font-extrabold uppercase sm:mt-1.5">
              {pair ? ids.map((g) => GUNS[g].name).join(" or ") : main.name}
            </h3>
          </div>
          <p className="data text-xs text-mute">
            {main.kind} · {ids.flatMap((g) => GUNS[g].features).join(" · ")}
          </p>
          <p className="hidden max-w-sm text-bone/85 sm:block">{pair ? `${main.line}` : main.line}</p>
          <dl className="mt-1 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-steel/60 pt-3 sm:mt-2 sm:gap-y-3 sm:pt-4">
            {pellets.map((x) => (
              <div key={x.name}>
                <dt className="eyebrow text-[0.65rem] text-mute">{x.name}</dt>
                <dd className={`data mt-0.5 text-base sm:mt-1 sm:text-lg ${x.n ? "text-bone" : "text-steel"}`}>
                  {x.n ? (
                    <>
                      {x.n} <span className="text-xs text-mute">pellets</span>
                    </>
                  ) : (
                    "Not included"
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          data-stage
          className="blueprint-grid relative order-1 flex flex-col items-center justify-center gap-12 border border-blue/10 px-4 py-12 sm:min-h-[30vh] sm:px-10 sm:py-16 lg:order-2 lg:min-h-[58vh] lg:flex-row lg:gap-6 lg:px-12"
        >
          {ids.map((g, i) => (
            <div key={g} className={`flex w-full items-center justify-center ${pair ? "lg:w-1/2" : ""}`}>
              {i > 0 && (
                <span className="eyebrow mr-0 mb-0 hidden shrink-0 border border-steel px-2 py-1 text-mute lg:mr-6 lg:inline-block">
                  or
                </span>
              )}
              <GunFigure id={g} className={pair ? "w-[80%] lg:w-full" : "w-full"} />
            </div>
          ))}
          <span aria-hidden className="eyebrow absolute top-3 left-4 hidden text-blue/60 sm:inline">
            Spec sheet {pad(index + 1)}
          </span>
        </div>
      </div>
    </article>
  );
}

/** Lane 02: the five guns as spec sheets. */
export function Arsenal() {
  return (
    <section id="arsenal" className="relative bg-ink-0 pb-16 sm:pb-32 lg:pb-0">
      <Reveal className="mx-auto max-w-[1440px] px-5 pt-16 pb-10 sm:px-8 sm:pt-32 lg:px-10 lg:pb-4">
        <div data-reveal="up">
          <LaneMarker lane={ARSENAL.lane} label={ARSENAL.label} />
        </div>
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <h2 className="font-display text-display font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {ARSENAL.title}
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block text-mute">
                {ARSENAL.titleMuted}
              </span>
            </span>
          </h2>
          <div data-reveal="up" className="flex flex-col gap-3">
            <p className="text-lead text-bone/85">{ARSENAL.intro}</p>
            <p className="data text-xs text-mute">
              {ARSENAL.sidearmChoice} {ARSENAL.footnote}
            </p>
          </div>
        </div>
      </Reveal>
      <ArsenalTrack count={LINEUP.length}>
        {LINEUP.map((slot, i) => (
          <Panel key={Array.isArray(slot) ? slot.join("-") : slot} slot={slot} index={i} total={LINEUP.length} />
        ))}
      </ArsenalTrack>
    </section>
  );
}

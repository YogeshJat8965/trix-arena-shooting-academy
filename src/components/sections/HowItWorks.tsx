import { LaneMarker } from "@/components/brand/LaneMarker";
import { Reticle } from "@/components/brand/Reticle";
import { Viewfinder } from "@/components/brand/Viewfinder";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import { Reveal } from "@/components/ui/Reveal";
import { HOW } from "@/content/copy";
import { HowMotion } from "./HowMotion";

const PHOTOS: Record<string, PhotoKey> = { Aim: "aim", Brag: "score-check" };
const pad = (n: number) => String(n).padStart(2, "0");

/** Lane 03: the session as five range commands. */
export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative overflow-hidden bg-ink py-16 sm:py-32">
      <Reticle className="pointer-events-none absolute top-[18%] -left-[18%] w-[62vw] max-w-none text-bone/[0.035]" />
      <div className="relative mx-auto grid max-w-[1440px] gap-14 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.4fr] lg:gap-20 lg:px-10">
        <Reveal className="self-start lg:sticky lg:top-28">
          <div data-reveal="up">
            <LaneMarker lane={HOW.lane} label={HOW.label} />
          </div>
          <h2 className="font-display text-display mt-10 font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {HOW.title}
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block text-mute">
                {HOW.titleMuted}
              </span>
            </span>
          </h2>
        </Reveal>

        <HowMotion>
          {/* the pellet's flight: faint dashed guide + a red line drawn by the scroll */}
          <svg
            aria-hidden
            viewBox="0 0 40 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-6 bottom-6 left-[15px] h-[calc(100%-3rem)] w-10 overflow-visible sm:left-[19px]"
          >
            <path
              d="M8 0C30 160 2 330 20 500S38 840 8 1000"
              fill="none"
              stroke="var(--color-steel)"
              strokeWidth="1.2"
              strokeDasharray="2 8"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              data-traj
              d="M8 0C30 160 2 330 20 500S38 840 8 1000"
              fill="none"
              stroke="var(--color-red)"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <ol className="relative">
            {HOW.steps.map((s, i) => {
              const photo = PHOTOS[s.word];
              return (
                <li
                  key={s.word}
                  data-step={s.word.toLowerCase()}
                  data-active=""
                  className="group/step relative grid grid-cols-[2.5rem_1fr] gap-5 border-b border-steel/50 py-9 last:border-0 sm:grid-cols-[3.25rem_1fr] sm:gap-8 sm:py-12"
                >
                  <span className="relative z-10 flex flex-col items-center pt-3">
                    <span className="step-dot size-3 rounded-full border-2 border-steel bg-ink transition-colors duration-500" />
                    <span className="data mt-3 text-xs text-mute">{pad(i + 1)}</span>
                  </span>
                  <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
                    <div>
                      <p className="step-word font-stencil text-[clamp(3.6rem,9vw,8.5rem)] leading-[0.82] font-extrabold uppercase">
                        {s.word}
                      </p>
                      <p className="mt-4 max-w-md text-bone/80">{s.text}</p>
                    </div>
                    {photo && (
                      <Viewfinder
                        className="w-full max-w-[260px] justify-self-start md:justify-self-end"
                        offset={7}
                        arm={12}
                      >
                        <div className="relative aspect-[4/3] overflow-hidden border border-ink-3">
                          <Photo k={photo} sizes="260px" />
                        </div>
                      </Viewfinder>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </HowMotion>
      </div>
    </section>
  );
}

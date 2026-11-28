import type { Metadata } from "next";
import { LightStrips } from "@/components/brand/LightStrips";
import { TargetFace, toCardPct, type Hole } from "@/components/hero/TargetFace";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { NOT_FOUND } from "@/content/copy";

export const metadata: Metadata = { title: "Missed (404)" };

// one shot, well off the paper's rings, top-right corner
const MISS: Hole = { id: 1, x: 1.12, y: -0.97, seed: 7, player: "solo", score: 0 };

/** 404: "Missed. 0.0." A practice card with a single hole nowhere near the bull. */
export default function NotFound() {
  return (
    <section className="relative flex min-h-svh items-center overflow-hidden pt-[calc(72px+2.5rem)] pb-20">
      <LightStrips />
      <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_minmax(0,440px)] lg:px-10">
        <div>
          <p className="eyebrow text-red">Error 404 · Off target</p>
          <p className="data mt-6 text-[clamp(5.5rem,16vw,11rem)] leading-[0.8] text-red" aria-hidden>
            {NOT_FOUND.score}
          </p>
          <h1 className="font-display text-display mt-6 font-extrabold uppercase">{NOT_FOUND.title}</h1>
          <p className="text-lead mt-5 max-w-md text-mute">{NOT_FOUND.text}</p>
          <div className="mt-9 flex flex-wrap gap-4">
            <ButtonLink href="/" icon="arrow">
              {NOT_FOUND.cta}
            </ButtonLink>
            <ButtonLink href="/book" variant="secondary" icon="none">
              Book a lane
            </ButtonLink>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[440px] rotate-[2.5deg]" aria-hidden>
          <div className="relative aspect-square shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
            <TargetFace holes={[MISS]} />
            <span
              className="absolute size-[17%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-deep"
              style={{ left: `${toCardPct(MISS.x)}%`, top: `${toCardPct(MISS.y)}%` }}
            />
            <span
              className="data absolute -translate-x-full text-sm font-semibold text-red-deep"
              style={{ left: `${toCardPct(MISS.x) - 9}%`, top: `${toCardPct(MISS.y) + 4}%` }}
            >
              0.0 ↗
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

import { LightStrips } from "@/components/brand/LightStrips";
import { Pellet } from "@/components/brand/Pellet";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Photo } from "@/components/ui/Photo";
import { HERO } from "@/content/copy";
import { HeroMotion } from "./HeroMotion";
import { TargetGame } from "./TargetGame";

/** Home hero: the pitch on the left, the practice target on the right. */
export function Hero() {
  return (
    <section id="top" aria-label="Trix Arena" className="relative isolate overflow-clip bg-ink-0">
      <HeroMotion>
        <div data-hero="pin" className="relative flex min-h-[100svh] flex-col pt-[72px]">
          {/* backdrop: the range down the lane, pushed back hard */}
          <div data-hero="bg" aria-hidden className="absolute inset-0 -z-10">
            <Photo k="hero-lane" sizes="100vw" priority decorative className="opacity-45" />
            <div className="absolute inset-0 bg-linear-to-t from-ink-0 via-ink-0/70 to-ink-0/35" />
            <div className="absolute inset-0 bg-linear-to-r from-ink-0/95 via-ink-0/60 to-ink-0/20" />
            {/* soft haze from radial gradients, not blur filters: same look, nothing to
                re-blur each frame while it drifts (matters on mid-range phones) */}
            <div className="fog absolute top-[2%] left-[24%] h-[76vh] w-[82vw] bg-[radial-gradient(closest-side,rgb(236_232_225/0.05),rgb(236_232_225/0.025)_55%,transparent)]" />
            <div className="fog fog-b absolute top-[38%] left-[-16%] h-[66vh] w-[72vw] bg-[radial-gradient(closest-side,rgb(36_197_249/0.05),rgb(36_197_249/0.025)_55%,transparent)]" />
          </div>
          <LightStrips />

          <div className="mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-14 px-5 pt-8 pb-10 sm:px-8 lg:grid-cols-[1.12fr_1fr] lg:gap-12 lg:px-10 lg:pt-10">
            <div data-hero="copy" className="@container flex flex-col items-start gap-6 sm:gap-7">
              <span data-hero-in className="eyebrow text-mute">
                {HERO.eyebrow}
              </span>
              <h1 className="hero-title font-display text-hero font-black uppercase">
                {HERO.title.map((line) => (
                  <span key={line} className="block overflow-hidden pb-[0.02em]">
                    <span data-hero-line className="block">
                      {line}
                    </span>
                  </span>
                ))}
                <span className="mt-3 block overflow-hidden">
                  <span data-hero-line className="block font-display text-title font-extrabold text-red">
                    {HERO.titleAccent}
                  </span>
                </span>
              </h1>
              <p data-hero-in className="text-lead max-w-xl text-bone/90">
                {HERO.sub}
              </p>
              <div data-hero-in className="flex flex-wrap items-center gap-4">
                <ButtonLink href="/book" size="lg">
                  {HERO.cta}
                </ButtonLink>
                <ButtonLink href="/#experiences" variant="secondary" size="lg">
                  {HERO.ctaSecondary}
                </ButtonLink>
              </div>
            </div>

            <div data-hero="stage" className="w-full pt-6 lg:pt-0">
              <TargetGame />
            </div>
          </div>

          <div data-hero="facts" className="mx-auto w-full max-w-[1440px] px-5 pb-8 sm:px-8 lg:px-10">
            <ul data-hero-in className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-steel/60 pt-5">
              {HERO.facts.map((f, i) => (
                <li key={f} className="eyebrow flex items-center gap-5 text-mute">
                  {i > 0 && <Pellet className="h-2 w-auto text-red" />}
                  {f}
                </li>
              ))}
            </ul>
          </div>

          {/* scope vignette for the scroll zoom (desktop) */}
          <div
            data-hero="vignette"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 opacity-0"
            style={{
              background: "radial-gradient(circle at 50% 50%, transparent 0 14%, rgb(11 11 13 / 0.9) 34%, #0b0b0d 52%)",
            }}
          />
        </div>
      </HeroMotion>
    </section>
  );
}

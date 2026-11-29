import { LaneMarker } from "@/components/brand/LaneMarker";
import { PelletHole } from "@/components/brand/Pellet";
import { TargetRings } from "@/components/brand/TargetRings";
import { PhoneIcon, ShieldIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/Photo";
import { Reveal } from "@/components/ui/Reveal";
import { SAFETY } from "@/content/copy";
import { SITE } from "@/content/site";
import { telHref, whatsappHref } from "@/lib/contact";

const pad = (n: number) => String(n).padStart(2, "0");

/** Lane 04: the range rules, printed on target stock like a real range placard. */
export function Safety() {
  return (
    <Reveal as="section" id="safety" className="paper relative overflow-hidden py-16 sm:py-32">
      {/* perforated tear strips along the edges of the sheet */}
      <div aria-hidden className="perf-edge absolute inset-x-0 top-0 h-3" />
      <div aria-hidden className="perf-edge absolute inset-x-0 bottom-0 h-3 rotate-180" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <PelletHole seed={41} className="absolute top-[9%] left-[48%] w-9" />
        <PelletHole seed={42} className="absolute top-[78%] left-[4%] w-7" />
        <PelletHole seed={43} className="absolute top-[88%] left-[63%] w-8" />
      </div>

      <div className="relative mx-auto grid max-w-[1440px] gap-16 px-5 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:px-10">
        <div>
          <div data-reveal="up">
            <LaneMarker lane={SAFETY.lane} label={SAFETY.label} tone="paper" />
          </div>
          <h2 className="font-stencil text-display mt-10 font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {SAFETY.title}
              </span>
            </span>
          </h2>
          <p data-reveal="up" className="text-lead mt-4 text-paper-mute">
            {SAFETY.intro}
          </p>

          <div data-reveal="up" className="mt-10 border-2 border-paper-ink">
            <div className="flex items-center justify-between gap-4 bg-paper-ink px-5 py-3 text-paper">
              <span className="eyebrow">
                Range rules<span className="hidden sm:inline"> · read before you shoot</span>
              </span>
              <ShieldIcon className="size-5 shrink-0" />
            </div>
            <ol>
              {SAFETY.rules.map((rule, i) => (
                <li
                  key={rule}
                  className="grid grid-cols-[2.25rem_1fr] items-baseline gap-3 border-b border-paper-ink/15 px-5 py-4 last:border-0"
                >
                  <span className="data text-sm text-red-deep">{pad(i + 1)}</span>
                  <span className="text-[1.05rem] text-paper-ink">{rule}</span>
                </li>
              ))}
            </ol>
          </div>

          <p data-reveal="up" className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-paper-mute">
            {SAFETY.note}
            <a
              href={telHref()}
              className="inline-flex items-center gap-2 font-semibold text-blue-deep underline-offset-4 hover:underline"
            >
              <PhoneIcon className="size-4" /> {SITE.phone.primary}
            </a>
            <a
              href={whatsappHref("Hi Trix Arena! I have a question before I book.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-blue-deep underline-offset-4 hover:underline"
            >
              <WhatsAppIcon className="size-4" /> WhatsApp
            </a>
          </p>
        </div>

        {/* pinned photo, a shot card, and the officer's stamp */}
        <div data-reveal="up" className="relative mx-auto w-full max-w-[520px] pb-24 lg:pb-28">
          <figure className="relative rotate-[2deg] bg-paper-2 p-3 shadow-[0_30px_60px_-30px_rgb(60_45_25/0.55)]">
            <span aria-hidden className="absolute -top-3 left-8 h-7 w-20 -rotate-6 bg-bone/70 shadow-sm" />
            <span aria-hidden className="absolute -top-3 right-10 h-7 w-16 rotate-[8deg] bg-bone/70 shadow-sm" />
            <div className="relative aspect-[4/5] overflow-hidden">
              <Photo k="safety" sizes="(min-width: 1024px) 480px, 90vw" />
            </div>
            <figcaption className="data mt-3 text-right text-xs text-paper-mute">{SAFETY.photoCaption}</figcaption>
          </figure>
          <div className="absolute -bottom-2 -left-4 w-[46%] -rotate-[5deg] bg-paper p-[4%] shadow-[0_24px_40px_-20px_rgb(60_45_25/0.6)] sm:-left-10">
            <TargetRings variant="print" numbers className="w-full" title="A practice card with a tight group" />
            <PelletHole seed={51} className="absolute top-[44%] left-[46%] w-[8%]" />
            <PelletHole seed={52} className="absolute top-[49%] left-[51%] w-[8%]" />
            <PelletHole seed={53} className="absolute top-[41%] left-[52%] w-[8%]" />
          </div>
          <span
            aria-hidden
            className="font-stencil absolute right-0 bottom-6 rotate-[-8deg] border-[3px] border-red-deep px-3 py-1.5 text-xl leading-none font-extrabold text-red-deep uppercase opacity-85 sm:text-2xl"
          >
            {SAFETY.stamp[0]}
            <br />
            {SAFETY.stamp[1]}
          </span>
        </div>
      </div>
    </Reveal>
  );
}

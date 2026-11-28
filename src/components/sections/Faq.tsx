import { LaneMarker } from "@/components/brand/LaneMarker";
import { Reticle } from "@/components/brand/Reticle";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { CrosshairIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { FAQ, FAQ_SECTION } from "@/content/copy";
import { whatsappHref } from "@/lib/contact";

const pad = (n: number) => String(n).padStart(2, "0");

/** Lane 06: questions as a range-rules list. Native <details>: works without JS. */
export function Faq() {
  return (
    <Reveal as="section" id="faq" className="relative overflow-hidden bg-ink py-24 sm:py-32">
      <Reticle className="pointer-events-none absolute -right-[20%] -bottom-[25%] w-[60vw] max-w-none text-bone/[0.035]" />
      <div className="relative mx-auto grid max-w-[1440px] gap-14 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.4fr] lg:gap-20 lg:px-10">
        <div className="self-start lg:sticky lg:top-28">
          <div data-reveal="up">
            <LaneMarker lane={FAQ_SECTION.lane} label={FAQ_SECTION.label} />
          </div>
          <h2 className="font-display text-display mt-10 font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {FAQ_SECTION.title}
              </span>
            </span>
          </h2>
          <div data-reveal="up" className="mt-8 flex flex-col items-start gap-4">
            <p className="text-mute">Something we didn&apos;t cover? The range answers on WhatsApp.</p>
            <ButtonLink
              href={whatsappHref("Hi Trix Arena! I have a question.")}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              icon="none"
            >
              <span className="inline-flex items-center gap-2.5">
                <WhatsAppIcon className="size-5" /> Ask the range
              </span>
            </ButtonLink>
          </div>
        </div>

        <div data-reveal="up" className="border-t border-steel/60">
          {FAQ.map((f, i) => (
            <details key={f.q} className="faq group/q border-b border-steel/60" name="faq">
              <summary className="flex cursor-pointer list-none items-center gap-5 py-6 [&::-webkit-details-marker]:hidden">
                <span className="data w-10 shrink-0 text-xs text-red">Q.{pad(i + 1)}</span>
                <span className="flex-1 text-[1.15rem] leading-snug text-bone transition-colors group-hover/q:text-white sm:text-xl">
                  {f.q}
                </span>
                <CrosshairIcon className="size-5 shrink-0 text-mute transition-transform duration-500 ease-snap group-open/q:rotate-90 group-open/q:text-red" />
              </summary>
              <div className="faq-a pb-7 pl-15 text-bone/75 sm:pr-10">
                <p className="max-w-2xl leading-relaxed">{f.a}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

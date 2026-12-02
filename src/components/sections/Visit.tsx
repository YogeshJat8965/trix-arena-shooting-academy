import { LaneMarker } from "@/components/brand/LaneMarker";
import { LightStrips } from "@/components/brand/LightStrips";
import { Reticle } from "@/components/brand/Reticle";
import { OpenStatus } from "@/components/shell/OpenStatus";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/Photo";
import { Reveal } from "@/components/ui/Reveal";
import { FINAL_CTA } from "@/content/copy";
import { formatINR } from "@/content/packages";
import { SITE } from "@/content/site";
import { fromPrice, mapsHref, telHref, whatsappHref } from "@/lib/contact";

/** Lane 07: the last call to book, and how to find the range. */
export function Visit() {
  return (
    <Reveal as="section" id="visit" className="relative isolate overflow-hidden bg-ink-0 py-16 sm:py-36">
      <div aria-hidden className="absolute inset-0 -z-10">
        <Photo k="lane-pistol" sizes="100vw" decorative className="opacity-30" focus="50% 40%" />
        <div className="absolute inset-0 bg-linear-to-b from-ink-0 via-ink-0/60 to-ink-0" />
        <div className="absolute inset-0 bg-linear-to-r from-ink-0/90 via-ink-0/40 to-ink-0/80" />
      </div>
      <LightStrips />

      <div className="relative mx-auto grid max-w-[1440px] gap-16 px-5 sm:px-8 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:px-10">
        <div>
          <div data-reveal="up">
            <LaneMarker lane={FINAL_CTA.lane} label={FINAL_CTA.label} />
          </div>
          <h2 className="font-display mt-10 text-hero font-black uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {FINAL_CTA.titleLines[0]}
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block text-red">
                {FINAL_CTA.titleLines[1]}
              </span>
            </span>
          </h2>
          <p data-reveal="up" className="eyebrow mt-6 text-mute">
            {FINAL_CTA.sub} · <span className="whitespace-nowrap">From {formatINR(fromPrice)}</span>
          </p>
          <div data-reveal="up" className="mt-9 flex flex-wrap items-center gap-4">
            <ButtonLink href="/book" size="lg">
              {FINAL_CTA.cta}
            </ButtonLink>
            <ButtonLink
              href={whatsappHref()}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              size="lg"
              icon="none"
            >
              <span className="inline-flex items-center gap-2.5">
                <WhatsAppIcon className="size-5" /> {FINAL_CTA.whatsapp}
              </span>
            </ButtonLink>
          </div>
        </div>

        {/* range card */}
        <div data-reveal="up" className="metal relative overflow-hidden border border-ink-3">
          <a
            href={mapsHref}
            target="_blank"
            rel="noreferrer"
            aria-label="Open Trix Arena in Google Maps"
            className="blueprint-grid group/map relative flex h-40 items-center justify-center overflow-hidden border-b border-ink-3"
          >
            <Reticle className="w-36 text-blue/70 transition-transform duration-500 ease-snap group-hover/map:scale-110" />
            <span className="eyebrow absolute top-3 left-4 text-blue/70">Dhanori · Pune</span>
            <span className="eyebrow absolute right-4 bottom-3 text-[0.6rem] text-mute group-hover/map:text-bone">
              Open in Maps ↗
            </span>
            <span className="absolute size-2.5 rounded-full bg-red shadow-[0_0_0_6px_rgb(251_74_64/0.2)]" />
          </a>
          <ul className="flex flex-col gap-4 p-6 text-bone sm:p-7">
            <li>
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex gap-3 underline decoration-steel underline-offset-4 hover:text-red"
              >
                <MapPinIcon className="mt-0.5 size-5 shrink-0 text-mute" /> {SITE.address}
              </a>
            </li>
            <li className="flex flex-wrap items-center gap-3">
              <ClockIcon className="size-5 shrink-0 text-mute" />
              <span>
                {SITE.hours.days}, {SITE.hours.label}
              </span>
              <OpenStatus />
            </li>
            <li>
              <a href={telHref()} className="inline-flex gap-3 hover:text-red">
                <PhoneIcon className="size-5 shrink-0 text-mute" /> {SITE.phone.primary}
              </a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className="inline-flex gap-3 hover:text-red">
                <MailIcon className="size-5 shrink-0 text-mute" /> {SITE.email}
              </a>
            </li>
          </ul>
          <div className="grid grid-cols-2 border-t border-ink-3">
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="eyebrow flex items-center justify-center gap-2 py-4 text-bone transition-colors hover:bg-ink-3"
            >
              <MapPinIcon className="size-4" /> {FINAL_CTA.directions}
            </a>
            <a
              href={telHref()}
              className="eyebrow flex items-center justify-center gap-2 border-l border-ink-3 py-4 text-bone transition-colors hover:bg-ink-3"
            >
              <PhoneIcon className="size-4" /> {FINAL_CTA.call}
            </a>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

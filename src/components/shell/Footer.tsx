import Link from "next/link";
import { CrossedRifles } from "@/components/brand/CrossedRifles";
import { Lockup, TrixOutline } from "@/components/brand/Wordmark";
import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { FOOTER } from "@/content/copy";
import { SITE } from "@/content/site";
import { mapsHref, telHref, whatsappHref } from "@/lib/contact";
import { BackToTop, FooterLanes } from "./FooterLinks";
import { OpenStatus } from "./OpenStatus";

function Col({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="eyebrow text-mute">{title}</h2>
      {children}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-steel/60 bg-ink-0">
      <CrossedRifles className="pointer-events-none absolute -top-6 -right-28 w-[560px] max-w-none text-bone/[0.035]" />
      <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1.1fr_1.2fr] lg:py-20">
          <div className="flex flex-col items-start gap-6">
            <Lockup className="text-[2.3rem]" />
            <p className="max-w-xs text-mute">{FOOTER.blurb}</p>
            <OpenStatus />
          </div>

          <Col title="Lanes">
            <FooterLanes />
          </Col>

          <Col title="Visit">
            <ul className="flex flex-col gap-4 text-bone">
              <li>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex gap-3 underline decoration-steel underline-offset-4 hover:text-red"
                >
                  <MapPinIcon className="mt-0.5 size-5 shrink-0 text-mute" />
                  <span>{SITE.address}</span>
                </a>
              </li>
              <li className="flex gap-3">
                <ClockIcon className="mt-0.5 size-5 shrink-0 text-mute" />
                <span>
                  {SITE.hours.days}
                  <span className="block text-mute">{SITE.hours.label}</span>
                </span>
              </li>
              <li>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="eyebrow text-red underline underline-offset-4"
                >
                  Get directions →
                </a>
              </li>
            </ul>
          </Col>

          <Col title="Talk to us">
            <ul className="flex flex-col gap-4 text-bone">
              <li className="flex gap-3">
                <PhoneIcon className="mt-0.5 size-5 shrink-0 text-mute" />
                <span className="flex flex-col">
                  <a href={telHref()} className="hover:text-red">
                    {SITE.phone.primary}
                  </a>
                  <a href={telHref(SITE.phone.secondary)} className="text-mute hover:text-red">
                    {SITE.phone.secondary}
                  </a>
                </span>
              </li>
              <li>
                <a href={whatsappHref()} target="_blank" rel="noreferrer" className="inline-flex gap-3 hover:text-red">
                  <WhatsAppIcon className="size-5 shrink-0 text-mute" />
                  WhatsApp us
                </a>
              </li>
              <li>
                <a href={`mailto:${SITE.email}`} className="inline-flex gap-3 hover:text-red">
                  <MailIcon className="size-5 shrink-0 text-mute" />
                  {SITE.email}
                </a>
              </li>
            </ul>
          </Col>
        </div>

        <div className="flex flex-col gap-6 border-t border-steel/60 py-8">
          <p className="font-display text-title leading-none font-extrabold uppercase">
            Your aim. Your game. <span className="text-red">Your bragging rights.</span>
          </p>
        </div>

        <TrixOutline className="-mb-[1.5%] w-full text-bone/[0.09]" />

        <div className="flex flex-col gap-5 border-t border-steel/60 py-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="eyebrow text-mute">© 2026 {SITE.name}</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {FOOTER.legal.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                prefetch={false}
                className="eyebrow text-mute transition-colors hover:text-bone"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}

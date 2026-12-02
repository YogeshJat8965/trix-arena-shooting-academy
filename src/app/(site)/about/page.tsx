import type { Metadata } from "next";
import Link from "next/link";
import { CrossedRifles } from "@/components/brand/CrossedRifles";
import { Viewfinder } from "@/components/brand/Viewfinder";
import { PageHeader } from "@/components/pages/PageHeader";
import { OpenStatus } from "@/components/shell/OpenStatus";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ClockIcon, MailIcon, MapPinIcon, PhoneIcon, ShieldIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Photo } from "@/components/ui/Photo";
import { ABOUT } from "@/content/copy";
import { PACKAGES, formatINR, totalPellets } from "@/content/packages";
import { POLICIES } from "@/content/policies";
import { SITE } from "@/content/site";
import { mapsHref, telHref, whatsappHref } from "@/lib/contact";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "About & contact",
  description: `${ABOUT.intro} Address, opening hours, phone, WhatsApp and prices.`,
  path: "/about",
});

const LIVE = PACKAGES.filter((p) => p.active);

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5 border border-steel/60 bg-ink-2 p-6 sm:p-7">
      <h3 className="eyebrow text-mute">{title}</h3>
      {children}
    </div>
  );
}

export default function AboutPage() {
  return (
    // clip, not hidden: the header rings may bleed off-screen, and sticky still works
    <div className="overflow-x-clip">
      <div className="mx-auto max-w-[1200px] px-5 pt-[calc(72px+3rem)] pb-24 sm:px-8 sm:pt-[calc(72px+4rem)] lg:px-10">
        <PageHeader
          lane={ABOUT.lane}
          label={ABOUT.label}
          title={ABOUT.title}
          accent={ABOUT.accent}
          intro={ABOUT.intro}
        />

        {/* the range */}
        <section aria-label="About the range" className="mt-16 grid gap-12 lg:mt-24 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5 text-lg leading-relaxed text-bone/85">
              {ABOUT.story.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <dl className="grid grid-cols-2 border-t border-l border-steel/60">
              {ABOUT.facts.map((f) => (
                <div key={f.k} className="border-r border-b border-steel/60 p-4 sm:p-5">
                  <dt className="eyebrow text-mute">{f.k}</dt>
                  <dd className="mt-2 text-bone">{f.v}</dd>
                </div>
              ))}
            </dl>
            <p className="flex gap-3 border-l-2 border-red pl-4 text-mute">
              <ShieldIcon className="mt-0.5 size-5 shrink-0 text-red" />
              {ABOUT.notSold}
            </p>
          </div>
          <figure className="flex flex-col gap-3">
            <Viewfinder className="aspect-[4/5] w-full lg:aspect-auto lg:flex-1">
              <div className="absolute inset-0 overflow-hidden">
                <Photo k="bench-rifle" sizes="(min-width: 1024px) 520px, 100vw" />
              </div>
            </Viewfinder>
            <figcaption className="data text-xs text-mute">{ABOUT.photoCaption}</figcaption>
          </figure>
        </section>

        {/* prices: Razorpay's check wants them visible */}
        <section id="prices" aria-labelledby="prices-h" className="mt-24 scroll-mt-28 lg:mt-32">
          <h2 id="prices-h" className="font-display text-title font-extrabold uppercase">
            {ABOUT.prices.title}
          </h2>
          <p className="mt-3 max-w-2xl text-mute">{ABOUT.prices.note}</p>
          <ul className="mt-8 border-t border-steel/60">
            {LIVE.map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-b border-steel/60 py-5 md:grid-cols-[1.3fr_1fr_auto_auto]"
              >
                <div>
                  <span className="eyebrow text-[0.65rem] text-mute">
                    {p.format === "duo" ? "Duo · 2 shooters" : "Solo · 1 shooter"}
                  </span>
                  <p className="font-display mt-1 text-3xl leading-none font-extrabold uppercase">{p.name}</p>
                </div>
                <p className="data order-3 col-span-2 text-sm text-mute md:order-none md:col-span-1">
                  {p.loadout.length} guns · {totalPellets(p)} pellets
                </p>
                <p className="text-right">
                  <span className="data block text-2xl text-bone">{formatINR(p.price)}</span>
                  <span className="data block text-xs text-mute">{p.priceUnit}</span>
                </p>
                <div className="order-4 col-span-2 md:order-none md:col-span-1">
                  <ButtonLink
                    href={`/book?package=${p.id}`}
                    variant="secondary"
                    icon="arrow"
                    className="w-full md:w-auto"
                  >
                    Book
                  </ButtonLink>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* contact */}
        <section id="contact" aria-labelledby="contact-h" className="mt-24 scroll-mt-28 lg:mt-32">
          <h2 id="contact-h" className="font-display text-title font-extrabold uppercase">
            {ABOUT.contact.title}
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card title="Visit">
              <ul className="flex flex-col gap-4 text-bone">
                <li>
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex gap-3 underline decoration-steel underline-offset-4 hover:text-red"
                  >
                    <MapPinIcon className="mt-0.5 size-5 shrink-0 text-mute" />
                    {SITE.address}
                  </a>
                </li>
                <li className="flex flex-wrap items-center gap-3">
                  <ClockIcon className="size-5 shrink-0 text-mute" />
                  {SITE.hours.days}, {SITE.hours.label}
                  <OpenStatus />
                </li>
              </ul>
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="eyebrow mt-auto text-red underline underline-offset-4"
              >
                Get directions →
              </a>
            </Card>
            <Card title="Talk to us">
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
                  <a
                    href={whatsappHref()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex gap-3 hover:text-red"
                  >
                    <WhatsAppIcon className="size-5 shrink-0 text-mute" /> WhatsApp us
                  </a>
                </li>
                <li>
                  <a href={`mailto:${SITE.email}`} className="inline-flex gap-3 hover:text-red">
                    <MailIcon className="size-5 shrink-0 text-mute" /> {SITE.email}
                  </a>
                </li>
              </ul>
            </Card>
            <Card title={ABOUT.contact.business}>
              <div className="text-bone">
                <p>{SITE.name}</p>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-mute underline decoration-steel underline-offset-4 hover:text-red"
                >
                  {SITE.address}
                </a>
                <p className="mt-3 text-sm text-mute">{ABOUT.contact.payments}</p>
              </div>
              <ul className="mt-auto flex flex-col gap-2">
                {POLICIES.map((p) => (
                  <li key={p.href}>
                    <Link
                      href={p.href}
                      prefetch={false}
                      className="eyebrow text-mute underline-offset-4 hover:text-bone hover:underline"
                    >
                      {p.title} →
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        {/* last call */}
        <section className="relative mt-24 overflow-hidden border border-steel/60 bg-ink-0 px-6 py-12 sm:px-10 lg:mt-32">
          <CrossedRifles className="pointer-events-none absolute -right-16 -bottom-10 w-[420px] max-w-none text-bone/[0.04]" />
          <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-title font-extrabold uppercase">{ABOUT.cta.title}</h2>
              <p className="mt-3 max-w-xl text-mute">{ABOUT.cta.sub}</p>
            </div>
            <ButtonLink href="/book" size="lg">
              Book a lane
            </ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}

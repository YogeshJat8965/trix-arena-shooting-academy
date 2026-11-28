import Link from "next/link";
import { Pellet } from "@/components/brand/Pellet";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { POLICIES, type Policy, type PolicyBlock } from "@/content/policies";
import { SITE } from "@/content/site";
import { telHref, whatsappHref } from "@/lib/contact";
import { PageHeader } from "./PageHeader";
import { RichText } from "./RichText";

const num = (i: number) => String(i + 1).padStart(2, "0");
const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

function Block({ block }: { block: PolicyBlock }) {
  if (typeof block === "string")
    return (
      <p>
        <RichText text={block} />
      </p>
    );
  return (
    <ul className="flex flex-col gap-3">
      {block.list.map((item) => (
        <li key={item} className="flex gap-3.5">
          <Pellet className="mt-[0.6em] h-2 w-auto shrink-0 text-red" />
          <span>
            <RichText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Terms / Privacy / Refunds. Built for reading: a paper "short version" card first,
 * numbered clauses with a sticky index on wide screens, a measure of ~68 characters.
 */
export function PolicyPage({ policy, lane }: { policy: Policy; lane: number }) {
  const others = POLICIES.filter((p) => p.slug !== policy.slug);
  return (
    // clip, not hidden: the header rings may bleed off-screen, and sticky still works
    <div className="overflow-x-clip">
      <div className="mx-auto max-w-[1200px] px-5 pt-[calc(72px+3rem)] pb-24 sm:px-8 sm:pt-[calc(72px+4rem)] lg:px-10">
        <PageHeader
          lane={lane}
          label="The fine print"
          title={policy.title}
          intro={policy.intro}
          meta={<p className="data text-xs text-mute">Last updated {longDate(policy.updated)}</p>}
        />

        <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-28">
              <span className="eyebrow text-mute">On this page</span>
              <ol className="mt-5 flex flex-col gap-3 border-l border-steel/60">
                {policy.sections.map((s, i) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="group -ml-px flex gap-3 border-l border-transparent pl-4 text-sm text-mute transition-colors hover:border-red hover:text-bone"
                    >
                      <span className="data text-xs text-steel group-hover:text-red">{num(i)}</span>
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>

          <article className="min-w-0 max-w-[68ch]">
            <section aria-labelledby="short-version" className="paper relative p-6 text-paper-ink sm:p-8">
              <h2 id="short-version" className="eyebrow text-red-deep">
                The short version
              </h2>
              <ul className="mt-5 flex flex-col gap-3 text-[1.0625rem] leading-relaxed">
                {policy.summary.map((s) => (
                  <li key={s} className="flex gap-3.5">
                    <Pellet className="mt-[0.6em] h-2 w-auto shrink-0 text-red-deep" />
                    {s}
                  </li>
                ))}
              </ul>
            </section>

            {policy.sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="mt-12 scroll-mt-28">
                <div className="flex items-baseline gap-4 border-t border-steel/60 pt-6">
                  <span className="data text-sm text-red">{num(i)}</span>
                  <h2 id={`${s.id}-h`} className="font-display text-3xl leading-none font-extrabold uppercase">
                    {s.heading}
                  </h2>
                </div>
                <div className="mt-5 flex flex-col gap-4 pl-0 leading-[1.7] text-bone/85 sm:pl-10">
                  {s.body.map((b, j) => (
                    <Block key={j} block={b} />
                  ))}
                </div>
              </section>
            ))}

            <aside className="mt-16 border border-steel/60 bg-ink-2 p-6 sm:p-8">
              <h2 className="font-display text-2xl font-extrabold uppercase">Questions about this page?</h2>
              <p className="mt-2 text-mute">Talk to a person at the range. We usually reply within a few hours.</p>
              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-bone">
                <li>
                  <a href={telHref()} className="inline-flex items-center gap-2.5 hover:text-red">
                    <PhoneIcon className="size-5 text-mute" /> {SITE.phone.primary}
                  </a>
                </li>
                <li>
                  <a
                    href={whatsappHref("Hi Trix Arena, I have a question about your policies.")}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2.5 hover:text-red"
                  >
                    <WhatsAppIcon className="size-5 text-mute" /> WhatsApp
                  </a>
                </li>
                <li>
                  <a href={`mailto:${SITE.email}`} className="inline-flex items-center gap-2.5 hover:text-red">
                    <MailIcon className="size-5 text-mute" /> {SITE.email}
                  </a>
                </li>
              </ul>
            </aside>

            <nav aria-label="Other policies" className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
              {others.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  prefetch={false}
                  className="eyebrow text-mute underline-offset-4 transition-colors hover:text-bone hover:underline"
                >
                  {p.title} →
                </Link>
              ))}
              <Link
                href="/about"
                prefetch={false}
                className="eyebrow text-mute underline-offset-4 transition-colors hover:text-bone hover:underline"
              >
                About & contact →
              </Link>
            </nav>
          </article>
        </div>
      </div>
    </div>
  );
}

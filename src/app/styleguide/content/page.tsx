import type { Metadata } from "next";
import Link from "next/link";
import images from "@/content/images.generated.json";
import photos from "../../../../scripts/photos.json";
import { GUN_DRAWINGS } from "@/components/brand/gun-drawings";
import { Pellet } from "@/components/brand/Pellet";
import { Lockup } from "@/components/brand/Wordmark";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import { Tag } from "@/components/ui/Tag";
import {
  ARSENAL,
  EXPERIENCES,
  FAQ,
  FINAL_CTA,
  FOOTER,
  GALLERY,
  HERO,
  HOW,
  MARQUEE,
  NOT_FOUND,
  SAFETY,
} from "@/content/copy";
import { GUNS, LINEUP, type GunId } from "@/content/guns";
import { INCLUDED, PACKAGES, formatINR, gunCount, totalPellets } from "@/content/packages";
import { POLICIES } from "@/content/policies";
import { CONFIRM } from "@/content/site";
import { Section } from "../_components/Section";
import { SoundBoard } from "../_components/SoundBoard";

export const metadata: Metadata = { title: "Content & assets", robots: { index: false, follow: false } };

const NAV = [
  ["photos", "Photos"],
  ["guns", "Gun art"],
  ["sounds", "Sounds"],
  ["copy", "Copy deck"],
  ["packages", "Packages"],
  ["confirm", "To confirm"],
  ["policies", "Policies"],
] as const;

// Poster totals, to prove the config matches what the client printed.
const POSTER_TOTALS: Record<string, number> = {
  "solo-shooter": 46,
  "couple-date": 92,
  "bro-code": 72,
  "sis-code": 72,
  "sibling-showdown": 92,
};

function Copy({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 border-t border-steel/60 py-5 md:grid-cols-[180px_1fr] md:gap-8">
      <span className="eyebrow pt-1 text-mute">{label}</span>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  );
}

function DuoSplit({ blue, red, name }: { blue: PhotoKey; red: PhotoKey; name: string }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div className="relative grid aspect-[4/5] grid-cols-2 overflow-hidden border border-ink-3">
        {(
          [
            [blue, "blue"],
            [red, "red"],
          ] as const
        ).map(([k, side]) => (
          <div key={side} className="relative overflow-hidden">
            <Photo k={k} sizes="(min-width: 1024px) 200px, 45vw" />
            <div
              className={`absolute inset-0 mix-blend-soft-light ${side === "blue" ? "bg-blue/45" : "bg-red/45"}`}
              aria-hidden
            />
            <div className={`absolute inset-x-0 bottom-0 h-1 ${side === "blue" ? "bg-blue" : "bg-red"}`} aria-hidden />
            <div className="absolute inset-x-0 top-0 h-16 bg-linear-to-b from-ink/85 to-transparent" aria-hidden />
            <span className={`eyebrow absolute top-3 ${side === "blue" ? "left-3 text-blue" : "right-3 text-red"}`}>
              Player {side === "blue" ? "Blue" : "Red"}
            </span>
          </div>
        ))}
        <span className="font-display absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ink px-2 py-1 text-3xl font-black text-bone">
          VS
        </span>
      </div>
      <figcaption className="eyebrow text-bone">{name}</figcaption>
    </figure>
  );
}

export default function ContentReviewPage() {
  return (
    <main className="relative mx-auto max-w-[1360px] px-5 pb-24 sm:px-8 lg:px-12">
      <header className="flex flex-col gap-10 py-12 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Lockup className="text-[2.6rem] sm:text-[3.2rem]" />
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Tag tone="live">Phase 2 · Content & assets</Tag>
            <Link href="/styleguide" className="eyebrow text-mute underline underline-offset-4 hover:text-bone">
              ← Phase 1 brand kit
            </Link>
          </div>
        </div>
        <nav aria-label="Sections" className="flex flex-wrap gap-x-6 gap-y-3">
          {NAV.map(([id, label], i) => (
            <a key={id} href={`#${id}`} className="eyebrow text-mute transition-colors hover:text-bone">
              <span className="text-red">{String(i + 1).padStart(2, "0")}</span> {label}
            </a>
          ))}
        </nav>
      </header>

      {/* ------------------------------------------------------------- photos */}
      <Section
        id="photos"
        lane={1}
        label="Photos"
        intro="19 stand-ins from Pexels (free for commercial use), all run through one 'Trix grade' so different photographers read as one set: firmer contrast, matte blacks, cool shadows, warm highlights. Real range photos replace them with one command."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => {
            const meta = images[p.key as PhotoKey];
            return (
              <figure key={p.key} className="flex min-w-0 flex-col gap-2">
                <div className="relative aspect-[4/3] overflow-hidden border border-ink-3 bg-ink-2">
                  <Photo k={p.key as PhotoKey} sizes="(min-width: 1024px) 300px, 45vw" />
                </div>
                <figcaption className="flex flex-col gap-0.5">
                  <span className="data text-xs text-bone">{p.key}</span>
                  <span className="text-xs leading-snug text-mute">{p.role}</span>
                  <a
                    href={meta.credit}
                    className="data text-[0.65rem] text-mute underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Pexels {p.pexelsId}
                  </a>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <h3 className="eyebrow mt-16 mb-6 text-bone">
          Duo cards: split portraits (no stock photo shows two friends at a range)
        </h3>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <DuoSplit blue="bro-blue" red="bro-red" name="Bro Code" />
          <DuoSplit blue="sis-blue" red="sis-red" name="Sis Code" />
          <figure className="flex min-w-0 flex-col gap-3">
            <div className="relative aspect-[4/5] overflow-hidden border border-ink-3">
              <Photo k="couple" sizes="(min-width: 1024px) 400px, 90vw" />
            </div>
            <figcaption className="eyebrow text-bone">
              Couple Date (one photo, back to back, like the poster)
            </figcaption>
          </figure>
        </div>
      </Section>

      {/* ------------------------------------------------------------- guns */}
      <Section
        id="guns"
        lane={2}
        label="Gun art"
        intro="Hand-drawn from the client's posters, so these are the exact models they own: painted body plus cyan blueprint linework. Muzzles all point left."
      >
        <div className="flex flex-col gap-4">
          {(Object.keys(GUNS) as GunId[]).map((id) => {
            const g = GUNS[id];
            return (
              <article
                key={id}
                className="grid items-center gap-6 border border-ink-3 p-5 lg:grid-cols-[2fr_280px]"
              >
                <div className="blueprint-grid flex h-48 items-center justify-center bg-ink-0 p-6 text-blue">
                  <svg
                    viewBox={GUN_DRAWINGS[id].box.join(" ")}
                    role="img"
                    aria-label={`${g.maker} ${g.name}`}
                    className="h-full w-full overflow-visible"
                  >
                    {GUN_DRAWINGS[id].art(`sg-${id}`)}
                  </svg>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="eyebrow text-red">{g.role}</span>
                  <h4 className="font-display text-3xl font-extrabold uppercase">
                    {g.maker} {g.name}
                  </h4>
                  <span className="data text-xs text-mute">
                    {g.kind} · {g.features.join(" · ")}
                  </span>
                  <p className="text-sm text-mute">{g.line}</p>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-6 text-sm text-mute">
          Line-up order on the page:{" "}
          <span className="data text-bone">
            {LINEUP.map((s) => (Array.isArray(s) ? s.map((x) => GUNS[x].name).join(" / ") : GUNS[s].name)).join(" → ")}
          </span>
        </p>
      </Section>

      {/* ------------------------------------------------------------- sounds */}
      <Section
        id="sounds"
        lane={3}
        label="Sounds"
        intro="Synthesised in the browser: no audio files, nothing to license, ~0 KB. The site starts muted; the earmuffs toggle (Phase 3) turns these on. Click to listen (use headphones)."
      >
        <SoundBoard />
        <p className="mt-4 text-sm text-mute">
          WAV previews for listening outside the browser:{" "}
          <span className="data text-bone">assets-src/sound-previews/</span>
        </p>
      </Section>

      {/* ------------------------------------------------------------- copy deck */}
      <Section
        id="copy"
        lane={4}
        label="Copy deck"
        intro="Every word on the home page, in page order. Lines from the client's posters are reused on purpose."
      >
        <Copy label="Hero">
          <span className="eyebrow text-mute">{HERO.eyebrow}</span>
          <p className="font-display text-display font-black uppercase">
            {HERO.title.join(" ")} <span className="text-red">{HERO.titleAccent}</span>
          </p>
          <p className="text-lead">{HERO.sub}</p>
          <p className="data text-sm text-mute">
            [{HERO.cta}] [{HERO.ctaSecondary}] · {HERO.facts.join(" · ")}
          </p>
        </Copy>
        <Copy label="Hero game">
          <p>
            {HERO.game.prompt.desktop} <span className="text-mute">/ {HERO.game.prompt.touch}</span>
          </p>
          <ul className="flex flex-col gap-1 text-mute">
            {HERO.game.verdicts.map((v) => (
              <li key={v.min}>
                <span className="data text-bone">≥ {v.min}</span> {v.text}
              </li>
            ))}
          </ul>
          <p className="text-mute">
            Duel: {HERO.game.duel.blueTurn} → {HERO.game.duel.redTurn} → {HERO.game.duel.win("Blue", "1.2")} [
            {HERO.game.duel.cta}]
          </p>
          <p className="text-mute">Share: “{HERO.game.share("28.4", "trixarena.in")}”</p>
        </Copy>
        <Copy label="Marquee">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-display text-2xl font-bold uppercase">
            {MARQUEE.map((m, i) => (
              <span key={m} className="flex items-center gap-3">
                {i > 0 && <Pellet className="h-2.5 w-auto text-red" />}
                {m}
              </span>
            ))}
          </p>
        </Copy>
        {[EXPERIENCES, ARSENAL, HOW].map((s) => (
          <Copy key={s.label} label={`Lane 0${s.lane} · ${s.label}`}>
            <p className="font-display text-title font-extrabold uppercase">
              {s.title} <span className="text-mute">{s.titleMuted}</span>
            </p>
            {"intro" in s && <p className="text-mute">{s.intro}</p>}
            {"steps" in s && (
              <ol className="flex flex-col gap-2">
                {s.steps.map((st) => (
                  <li key={st.word} className="grid grid-cols-[90px_1fr] gap-4">
                    <span className="font-stencil text-2xl font-bold uppercase text-red">{st.word}</span>
                    <span className="text-mute">{st.text}</span>
                  </li>
                ))}
              </ol>
            )}
            {"sidearmChoice" in s && (
              <p className="data text-sm text-mute">
                {s.sidearmChoice} · {s.footnote}
              </p>
            )}
            {"duoNote" in s && (
              <p className="data text-sm text-mute">
                {s.duoNote} · {s.sessionNote} · {s.includedLabel}: {INCLUDED.join(", ")}
              </p>
            )}
          </Copy>
        ))}
        <Copy label={`Lane 0${SAFETY.lane} · Safety`}>
          <p className="font-stencil text-title font-extrabold uppercase">{SAFETY.title}</p>
          <p className="text-mute">{SAFETY.intro}</p>
          <ul className="flex flex-col gap-1">
            {SAFETY.rules.map((r) => (
              <li key={r} className="flex gap-3">
                <Pellet className="mt-[0.45em] h-2.5 w-auto shrink-0 text-red" />
                {r}
              </li>
            ))}
          </ul>
          <p className="text-mute">{SAFETY.note}</p>
        </Copy>
        <Copy label={`Lane 0${GALLERY.lane} · Gallery`}>
          <p className="font-display text-title font-extrabold uppercase">{GALLERY.title}</p>
          <p className="text-mute">{GALLERY.intro}</p>
        </Copy>
        <Copy label="Lane 06 · FAQ">
          <dl className="flex flex-col gap-4">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-bone">{f.q}</dt>
                <dd className="text-mute">{f.a}</dd>
              </div>
            ))}
          </dl>
        </Copy>
        <Copy label={`Lane 0${FINAL_CTA.lane} · Final CTA`}>
          <p className="font-display text-title font-extrabold uppercase">{FINAL_CTA.title}</p>
          <p className="data text-sm text-mute">
            {FINAL_CTA.sub} · [{FINAL_CTA.cta}] [{FINAL_CTA.whatsapp}] [{FINAL_CTA.call}] [{FINAL_CTA.directions}]
          </p>
        </Copy>
        <Copy label="Footer">
          <p className="text-mute">{FOOTER.blurb}</p>
          <p className="data text-sm text-mute">
            {FOOTER.nav.map((n) => n.label).join(" · ")} | {FOOTER.legal.map((n) => n.label).join(" · ")}
          </p>
          <p className="font-display text-xl font-bold uppercase">{FOOTER.sign}</p>
        </Copy>
        <Copy label="404">
          <p>
            <span className="data text-red">{NOT_FOUND.score}</span>{" "}
            <span className="font-display text-2xl font-black uppercase">{NOT_FOUND.title}</span>{" "}
            <span className="text-mute">{NOT_FOUND.text}</span>
          </p>
        </Copy>
      </Section>

      {/* ------------------------------------------------------------- packages */}
      <Section
        id="packages"
        lane={5}
        label="Packages"
        intro="Config that drives cards, booking and pricing. Totals are checked against the posters."
      >
        <div className="overflow-x-auto border border-ink-3">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="eyebrow text-mute">
              <tr className="border-b border-ink-3">
                <th className="p-4">Package</th>
                <th className="p-4">Price</th>
                <th className="p-4">Loadout</th>
                <th className="p-4">Pellets</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {PACKAGES.map((p) => {
                const total = totalPellets(p);
                const ok = total === POSTER_TOTALS[p.id];
                return (
                  <tr key={p.id} className="border-b border-ink-3 align-top last:border-0">
                    <td className="p-4">
                      <span className="font-display text-xl font-bold uppercase">{p.name}</span>
                      <span className="block text-mute">{p.hook}</span>
                    </td>
                    <td className="data p-4 whitespace-nowrap">
                      {formatINR(p.price)} <span className="text-mute">{p.priceUnit}</span>
                    </td>
                    <td className="data p-4 text-xs text-mute">
                      {p.loadout.map((l) => `${l.guns.map((g) => GUNS[g].name).join("/")} ×${l.pellets}`).join(" · ")}
                      <span className="block text-bone">{gunCount(p)} guns</span>
                    </td>
                    <td className="data p-4 whitespace-nowrap">
                      {total}{" "}
                      {ok ? (
                        <span className="text-blue">✓ poster</span>
                      ) : (
                        <span className="text-red">✕ poster {POSTER_TOTALS[p.id]}</span>
                      )}
                    </td>
                    <td className="p-4">{p.active ? <Tag tone="live">Live</Tag> : <Tag>Seasonal · off</Tag>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      {/* ------------------------------------------------------------- confirm */}
      <Section
        id="confirm"
        lane={6}
        label="To confirm"
        intro="The copy uses these placeholders until the client confirms. Everything else is decided."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {CONFIRM.map((c) => (
            <div key={c.field} className="flex flex-col gap-1 border border-red/40 p-4">
              <span className="eyebrow text-red">{c.field}</span>
              <span className="text-bone">Using: {c.placeholder}</span>
              <span className="text-sm text-mute">{c.why}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* ------------------------------------------------------------- policies */}
      <Section
        id="policies"
        lane={7}
        label="Policies"
        intro="Full drafts live on their own pages. The client reads and approves them before go-live (not legal advice)."
      >
        <div className="grid gap-6 md:grid-cols-3">
          {POLICIES.map((p) => (
            <a key={p.href} href={p.href} className="border border-ink-3 p-6 transition-colors hover:border-bone/40">
              <h3 className="font-display text-2xl font-bold uppercase">{p.title}</h3>
              <span className="data text-xs text-mute">
                {p.href} · {p.sections.length} sections
              </span>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-mute">
                {p.summary.map((s) => (
                  <li key={s} className="flex gap-3">
                    <Pellet className="mt-[0.45em] h-2 w-auto shrink-0 text-red" />
                    {s}
                  </li>
                ))}
              </ul>
            </a>
          ))}
        </div>
      </Section>
    </main>
  );
}

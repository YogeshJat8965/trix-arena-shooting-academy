import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import original from "../../../assets-src/client/logo.jpeg";
import { Badge } from "@/components/brand/Badge";
import { CrossedRifles } from "@/components/brand/CrossedRifles";
import { DistanceRuler } from "@/components/brand/DistanceRuler";
import { LaneMarker } from "@/components/brand/LaneMarker";
import { LightStrips } from "@/components/brand/LightStrips";
import { Pellet, PelletHole } from "@/components/brand/Pellet";
import { Reticle } from "@/components/brand/Reticle";
import { TargetRings } from "@/components/brand/TargetRings";
import { Trajectory } from "@/components/brand/Trajectory";
import { Viewfinder } from "@/components/brand/Viewfinder";
import { Lockup, TrixOutline, Wordmark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/Button";
import { EarmuffsIcon, EarmuffsOffIcon, ShieldIcon } from "@/components/ui/icons";
import { Tag } from "@/components/ui/Tag";
import { SHARE, SWATCHES, TEXT_PAIRS, contrast } from "@/design/tokens";
import { Card, Section } from "./_components/Section";
import { LogoStage } from "./_components/LogoStage";

export const metadata: Metadata = {
  title: "Brand kit",
  robots: { index: false, follow: false },
};

const NAV = [
  ["logo", "Logo"],
  ["colour", "Colour"],
  ["type", "Type"],
  ["ui", "Buttons & tags"],
  ["motifs", "Motifs"],
  ["texture", "Texture"],
  ["context", "In context"],
] as const;

export default function StyleguidePage() {
  return (
    <main className="relative mx-auto max-w-[1360px] px-5 pb-24 sm:px-8 lg:px-12">
      {/* ------------------------------------------------------------------ header */}
      <header className="flex flex-col gap-10 py-12 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Lockup className="text-[2.6rem] sm:text-[3.2rem]" />
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Tag tone="live">Phase 1 · Brand kit</Tag>
            <span className="eyebrow text-mute">Internal review · not linked from the site</span>
            <Link href="/styleguide/content" className="eyebrow text-red underline underline-offset-4">
              Phase 2 · Content & assets →
            </Link>
          </div>
        </div>
        <nav aria-label="Brand kit sections" className="flex flex-wrap gap-x-6 gap-y-3">
          {NAV.map(([id, label], i) => (
            <a key={id} href={`#${id}`} className="eyebrow text-mute transition-colors hover:text-bone">
              <span className="text-red">{String(i + 1).padStart(2, "0")}</span> {label}
            </a>
          ))}
        </nav>
      </header>

      {/* ------------------------------------------------------------------ logo */}
      <Section
        id="logo"
        lane={1}
        label="Logo"
        intro="Rebuilt as clean vectors from the client's 3D mockup. Same badge, now crisp at any size and animatable piece by piece."
      >
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <LogoStage />
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 gap-4">
              <figure className="flex flex-col gap-3">
                <div className="relative aspect-square overflow-hidden border border-ink-3">
                  <Image
                    src={original}
                    alt="Original logo file supplied by the client"
                    fill
                    sizes="300px"
                    className="object-cover"
                  />
                </div>
                <figcaption className="eyebrow text-mute">Before · JPEG mockup</figcaption>
              </figure>
              <figure className="flex flex-col gap-3">
                <div className="flex aspect-square items-center justify-center border border-ink-3 bg-ink-0 p-[9%]">
                  <Badge className="w-full" />
                </div>
                <figcaption className="eyebrow text-bone">After · SVG</figcaption>
              </figure>
            </div>
            <ul className="flex flex-col gap-3 text-[0.95rem] text-mute">
              {[
                ["Perfect circles", "the source rings were ~5–7% squashed (AI render)."],
                ["Symmetric rifles", "one rifle traced, the other mirrored, with a real over/under crossing."],
                ["Real type", "circular text re-set in Montserrat Bold on true arcs."],
                ["Same colours", "gradient sampled from the logo: blue plateau, lilac pass, red plateau."],
              ].map(([b, t]) => (
                <li key={b} className="flex gap-3">
                  <Pellet className="mt-[0.45em] h-2.5 w-auto shrink-0 text-red" />
                  <span>
                    <span className="text-bone">{b}:</span> {t}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card title="Badge · gradient" note="Default, on ink">
            <Badge className="w-44" />
          </Card>
          <Card title="Badge · bone" note="Single colour on dark">
            <Badge paint="var(--color-bone)" className="w-44" />
          </Card>
          <figure className="flex min-w-0 flex-col gap-4">
            <div className="paper flex min-h-56 items-center justify-center border border-paper-2 p-6">
              <Badge paint="var(--color-paper-ink)" className="w-44" />
            </div>
            <figcaption className="flex flex-col gap-1">
              <span className="eyebrow text-bone">Badge · ink</span>
              <span className="text-sm text-mute">On target paper</span>
            </figcaption>
          </figure>
          <Card title="App / tab icon" note="Simplified: no text below 64 px">
            <div className="flex items-end gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" width={72} height={72} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" width={32} height={32} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" width={16} height={16} />
            </div>
          </Card>
          <Card title="Wordmark" note="Traced; custom slanted i" className="sm:col-span-2">
            <Wordmark className="w-[min(100%,420px)]" />
          </Card>
          <Card title="Lockup" note="Navbar / footer" className="sm:col-span-2">
            <Lockup className="text-[2.2rem]" />
          </Card>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ colour */}
      <Section
        id="colour"
        lane={2}
        label="Colour"
        intro="Brand colours kept, balance changed: mostly matte charcoal and cream paper, so red and blue hit harder when they appear. Red means action. Blue is the partner."
      >
        <div className="flex flex-col gap-3">
          <div className="flex h-14 w-full overflow-hidden border border-ink-3">
            {SHARE.map((s) => (
              <div key={s.label} style={{ width: `${s.pct}%`, background: s.hex }} title={`${s.label} ${s.pct}%`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {SHARE.map((s) => (
              <span key={s.label} className="data text-xs text-mute">
                {s.label} <span className="text-bone">{s.pct}%</span>
              </span>
            ))}
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {SWATCHES.map((s) => (
            <div key={s.token} className="flex flex-col gap-3">
              <div className="aspect-[4/3] border border-ink-3" style={{ background: s.hex }} />
              <div className="flex flex-col gap-1">
                <span className="data text-sm text-bone">{s.token}</span>
                <span className="data text-xs text-mute">{s.hex}</span>
                <span className="text-xs leading-snug text-mute">{s.role}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-14">
          <h3 className="eyebrow mb-5 text-bone">Text contrast · WCAG 2.2 AA</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {TEXT_PAIRS.map((p) => {
              const ratio = contrast(p.fg, p.bg);
              const pass = ratio >= (p.large ? 3 : 4.5);
              return (
                <div key={p.label} className="flex flex-col gap-2 p-4" style={{ background: p.bg, color: p.fg }}>
                  <span className="text-lg font-semibold">Aa · ₹1,999</span>
                  <span className="data text-[0.7rem] opacity-90">{p.label}</span>
                  <span className="data text-[0.7rem]">
                    {ratio.toFixed(2)}:1 {pass ? "✓ AA" : "✕"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <div className="border border-ink-3 p-6">
            <h3 className="eyebrow mb-4 text-bone">Rules</h3>
            <ul className="flex flex-col gap-3 text-[0.95rem] text-mute">
              <li>Red and blue never get equal weight. 50/50 only on duo cards, where it means two players.</li>
              <li>Cyan text and red text never sit side by side. Neutral always in between.</li>
              <li>No gradients on buttons or backgrounds. Gradient is the logo&apos;s alone.</li>
              <li>Glow only on hover, focus or live states.</li>
            </ul>
          </div>
          <div className="flex items-center justify-center gap-0 border border-ink-3 p-6">
            <div className="flex h-24 flex-1 flex-col items-center justify-center bg-ink-2">
              <span className="eyebrow text-blue">Player Blue</span>
            </div>
            <div className="font-display z-10 -mx-3 bg-ink px-2 text-3xl font-black text-bone">VS</div>
            <div className="flex h-24 flex-1 flex-col items-center justify-center bg-ink-2">
              <span className="eyebrow text-red">Player Red</span>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ type */}
      <Section
        id="type"
        lane={3}
        label="Type"
        intro="Condensed display like range signage, a stencil cut for lane numbers and commands, mono for every number, and a wide, clean body face."
      >
        <div className="flex flex-col gap-14">
          <div className="flex flex-col gap-3">
            <span className="eyebrow text-mute">Hero · Big Shoulders 900 · fluid 60–176 px</span>
            <p className="font-display text-hero font-black uppercase">
              Your aim.
              <br />
              <span className="text-red">Your</span> game.
            </p>
          </div>
          <div className="grid gap-12 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-mute">Display · Big Shoulders 800</span>
              <p className="font-display text-display font-extrabold uppercase">Bragging rights included.</p>
            </div>
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-mute">Stencil · commands & lane numbers</span>
              <p className="font-stencil text-display font-extrabold uppercase">
                Load · <span className="text-mute">Aim</span> · <span className="text-red">Fire</span>
              </p>
            </div>
          </div>
          <div className="grid gap-12 lg:grid-cols-3">
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-mute">Title · Big Shoulders 700</span>
              <p className="font-display text-title font-bold uppercase">Two hearts. One target.</p>
            </div>
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-mute">Lead · Archivo 400</span>
              <p className="text-lead text-bone">
                Ten metres, five guns, one safety briefing. You don&apos;t need experience, just steady hands and a
                little trash talk.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <span className="eyebrow text-mute">Body · Archivo 400 · 16 px</span>
              <p className="text-mute">
                Every session is supervised by a range officer. Safety glasses are on us. Airguns and CO₂ guns only,
                with a briefing before your first shot.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <span className="eyebrow text-mute">Data · JetBrains Mono · tabular figures</span>
            <div className="flex flex-wrap items-baseline gap-x-10 gap-y-4">
              <span className="data text-5xl text-bone">₹1,999</span>
              <span className="data text-3xl text-bone">
                46 <span className="text-mute">pellets</span>
              </span>
              <span className="data text-3xl text-red">9.7</span>
              <span className="data text-xl text-mute">LANE 03 · 18:00</span>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ ui */}
      <Section
        id="ui"
        lane={4}
        label="Buttons & tags"
        intro="Cut-corner plates (like stencilled ammo crates). Primary is the only red block on screen. Hover the buttons."
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-6 border border-ink-3 p-8">
            <span className="eyebrow text-mute">On ink</span>
            <div className="flex flex-wrap items-center gap-4">
              <Button size="lg">Book a lane</Button>
              <Button variant="secondary">See experiences</Button>
              <Button variant="ghost">Call the range</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Tag tone="urgent">2 lanes left</Tag>
              <Tag tone="live">Open now · closes 9 PM</Tag>
              <Tag>Airgun & CO₂</Tag>
            </div>
            <div className="flex items-center gap-4 text-mute">
              <span className="flex size-11 items-center justify-center border border-steel text-bone">
                <EarmuffsIcon className="size-6" title="Sound on" />
              </span>
              <span className="flex size-11 items-center justify-center border border-steel">
                <EarmuffsOffIcon className="size-6" title="Sound off" />
              </span>
              <span className="text-sm">Sound toggle: ear protection on/off</span>
            </div>
          </div>
          <div className="paper flex flex-col gap-6 p-8">
            <span className="eyebrow text-paper-mute">On paper</span>
            <div className="flex flex-wrap items-center gap-4">
              <Button size="lg" tone="paper">
                Book a lane
              </Button>
              <Button variant="secondary" tone="paper">
                Safety rules
              </Button>
              <Button variant="ghost" tone="paper">
                Directions
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Tag tone="paper">Supervised</Tag>
              <Tag tone="paper">Glasses provided</Tag>
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ motifs */}
      <Section
        id="motifs"
        lane={5}
        label="Motifs"
        intro="The range itself is the decoration. Max two motifs per section, mostly faint, so the page feels rich without getting noisy."
      >
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          <Card title="Target rings · line" note="Huge and faint behind sections">
            <TargetRings numbers className="w-52 text-bone/50" />
          </Card>
          <figure className="flex min-w-0 flex-col gap-4">
            <div className="paper flex min-h-56 items-center justify-center border border-paper-2 p-6">
              <div className="relative w-52">
                <TargetRings variant="print" numbers className="w-full" title="10 metre air rifle target" />
                <PelletHole seed={3} className="absolute top-[41%] left-[46%] w-[9%]" />
                <PelletHole seed={8} className="absolute top-[47%] left-[51%] w-[9%]" />
                <PelletHole seed={5} className="absolute top-[30%] left-[58%] w-[9%]" />
              </div>
            </div>
            <figcaption className="flex flex-col gap-1">
              <span className="eyebrow text-bone">Target rings · print + pellet holes</span>
              <span className="text-sm text-mute">Hero target, safety section, scorecards</span>
            </figcaption>
          </figure>
          <Card title="Scope reticle" note="Duplex posts, mil-dots. Watermark and cursor">
            <Reticle className="w-48 text-bone/70" />
          </Card>
          <Card title="Crossed rifles" note="From the badge. Watermarks and dividers">
            <div className="flex flex-col items-center gap-6">
              <CrossedRifles paint="gradient" className="w-56" />
              <CrossedRifles className="w-40 text-bone/25" />
            </div>
          </Card>
          <Card title="Pellet" note="Airgun diabolo. Separators and list bullets">
            <div className="flex flex-wrap items-center justify-center gap-5 text-bone">
              <Pellet className="h-7 w-auto text-bone" />
              <Pellet className="h-5 w-auto text-red" />
              <Pellet className="h-3.5 w-auto text-mute" />
              <span className="font-display text-2xl font-bold uppercase">Aim</span>
              <Pellet className="h-2.5 w-auto text-red" />
              <span className="font-display text-2xl font-bold uppercase">Roast</span>
              <Pellet className="h-2.5 w-auto text-red" />
              <span className="font-display text-2xl font-bold uppercase">Repeat</span>
            </div>
          </Card>
          <Card title="Viewfinder brackets" note="Hover: brackets close in and lock red">
            <Viewfinder className="w-56">
              <div className="flex aspect-[4/3] items-center justify-center bg-ink-3">
                <span className="eyebrow text-mute">Photo / card</span>
              </div>
            </Viewfinder>
          </Card>
          <Card title="Lane marker" note="Every section label" className="sm:col-span-2">
            <LaneMarker lane={3} label="How it works" className="w-full" />
          </Card>
          <Card title="Distance ruler" note="Scroll position as metres to target">
            <div className="h-64">
              <DistanceRuler progress={0.35} />
            </div>
          </Card>
          <Card title="TRIX outline" note="Giant hairline wordmark, parallax" className="sm:col-span-2">
            <TrixOutline className="w-full text-bone/40" />
          </Card>
          <Card title="Trajectory" note="Dashed flight path between sections">
            <Trajectory className="w-full text-bone/60" />
          </Card>
          <Card title="Lane lights" note="Section edges: blue left, red right" className="sm:col-span-2 lg:col-span-3">
            <div className="relative h-56 w-full">
              <LightStrips />
              <span className="eyebrow absolute inset-0 flex items-center justify-center text-mute">Range lights</span>
            </div>
          </Card>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ texture */}
      <Section
        id="texture"
        lane={6}
        label="Texture"
        intro="Grain over everything (static), brushed metal on plates, fibred cream stock for paper sections."
      >
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="flex h-48 items-end border border-ink-3 bg-ink p-4">
            <span className="eyebrow text-mute">Ink + grain</span>
          </div>
          <div className="metal flex h-48 items-end border border-ink-3 p-4">
            <span className="eyebrow text-mute">Metal plate</span>
          </div>
          <div className="paper flex h-48 items-end p-4">
            <span className="eyebrow text-paper-mute">Target paper</span>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------------------------ in context */}
      <Section
        id="context"
        lane={7}
        label="In context"
        intro="Not final designs: a quick check that the palette and motifs work together in real-looking components before Phase 3 builds the actual sections."
      >
        {/* dark section */}
        <div className="relative overflow-hidden bg-ink-0 px-6 py-16 sm:px-12 sm:py-20">
          <TargetRings className="pointer-events-none absolute -top-[30%] -right-[18%] w-[80%] text-bone/[0.06]" />
          <TrixOutline className="pointer-events-none absolute bottom-[-6%] left-[-4%] w-[70%] text-bone/[0.07]" />
          <LightStrips />
          <div className="relative">
            <LaneMarker lane={1} label="Experiences" />
            <h3 className="font-display text-display mt-8 max-w-3xl font-extrabold uppercase">
              Pick your lane. <span className="text-mute">Settle the score.</span>
            </h3>
            <div className="mt-12 grid gap-8 md:grid-cols-2">
              <Viewfinder>
                <article className="metal flex h-full flex-col gap-6 border border-ink-3 p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="eyebrow text-mute">You vs the target</span>
                      <h4 className="font-display mt-2 text-4xl font-extrabold uppercase">Solo Shooter</h4>
                    </div>
                    <Tag tone="urgent">2 left today</Tag>
                  </div>
                  <p className="text-mute">Main character energy. Precision included.</p>
                  <div className="flex flex-col gap-2 border-t border-steel pt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                    <div>
                      <span className="data text-4xl text-bone">₹1,999</span>
                      <span className="data ml-2 text-xs text-mute">/ person</span>
                    </div>
                    <span className="data text-sm text-mute">5 guns · 46 pellets</span>
                  </div>
                  <Button className="w-full">Book Solo</Button>
                </article>
              </Viewfinder>
              <Viewfinder>
                <article className="flex h-full flex-col border border-ink-3">
                  <div className="grid grid-cols-2">
                    <div className="flex flex-col gap-1 bg-ink-2 p-5">
                      <span className="eyebrow text-blue">Player Blue</span>
                      <span className="data text-xs text-mute">Shooter 01</span>
                    </div>
                    <div className="flex flex-col items-end gap-1 bg-ink-2 p-5">
                      <span className="eyebrow text-red">Player Red</span>
                      <span className="data text-xs text-mute">Shooter 02</span>
                    </div>
                  </div>
                  <div className="metal flex flex-1 flex-col gap-6 p-7">
                    <div>
                      <span className="eyebrow text-mute">Two hearts. One target.</span>
                      <h4 className="font-display mt-2 text-4xl font-extrabold uppercase">Couple Date</h4>
                    </div>
                    <div className="flex flex-col gap-2 border-t border-steel pt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                      <div>
                        <span className="data text-4xl text-bone">₹3,200</span>
                        <span className="data ml-2 text-xs text-mute">/ two</span>
                      </div>
                      <span className="data text-sm text-mute">5 guns · 92 shared</span>
                    </div>
                    <Button className="w-full">Book Couple Date</Button>
                  </div>
                </article>
              </Viewfinder>
            </div>
          </div>
        </div>

        {/* paper section */}
        <div className="paper relative mt-6 overflow-hidden px-6 py-16 sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <PelletHole seed={11} className="absolute top-[12%] left-[62%] w-10" />
            <PelletHole seed={12} className="absolute top-[70%] left-[8%] w-8" />
            <PelletHole seed={13} className="absolute top-[80%] left-[88%] w-9" />
          </div>
          <div className="relative grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <LaneMarker lane={4} label="Safety" tone="paper" />
              <h3 className="font-stencil text-display mt-8 font-extrabold uppercase">Range rules</h3>
              <ul className="mt-8 flex flex-col gap-4">
                {[
                  "A range officer supervises every lane.",
                  "Safety glasses on, before anything else.",
                  "Briefing first. First-timers welcome.",
                  "Airguns and CO₂ only. No firearms.",
                ].map((rule) => (
                  <li key={rule} className="flex items-center gap-4 border-b border-paper-ink/15 pb-4 text-lg">
                    <ShieldIcon className="size-5 shrink-0 text-red-deep" />
                    {rule}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-paper-mute">
                Questions? <span className="font-semibold text-blue-deep">Call the range</span> before you come.
              </p>
            </div>
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-[min(80vw,360px)]">
                <TargetRings variant="print" numbers className="w-full drop-shadow-[0_18px_30px_rgb(60_45_25/0.25)]" />
                <PelletHole seed={21} className="absolute top-[44%] left-[47%] w-[8%]" />
                <PelletHole seed={22} className="absolute top-[49%] left-[44%] w-[8%]" />
                <PelletHole seed={23} className="absolute top-[40%] left-[53%] w-[8%]" />
              </div>
              <span className="data text-sm text-paper-mute">
                10.2 · 9.8 · 10.4 <span className="text-red-deep">= 30.4</span>
              </span>
            </div>
          </div>
        </div>
      </Section>

      <footer className="flex flex-wrap items-center justify-between gap-6 border-t border-steel/60 pt-10">
        <Lockup variant="compact" className="text-2xl" />
        <span className="eyebrow text-mute">Trix Arena · Brand kit v1 · Phase 1</span>
      </footer>
    </main>
  );
}

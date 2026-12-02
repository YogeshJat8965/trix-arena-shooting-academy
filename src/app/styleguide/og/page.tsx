import type { Metadata } from "next";
import { Badge } from "@/components/brand/Badge";
import { LightStrips } from "@/components/brand/LightStrips";
import { TargetRings } from "@/components/brand/TargetRings";
import { TargetFace, type Hole } from "@/components/hero/TargetFace";
import { HERO } from "@/content/copy";
import { formatINR } from "@/content/packages";
import { fromPrice } from "@/lib/contact";

export const metadata: Metadata = { title: "Share image", robots: { index: false, follow: false } };

const HOLES: Hole[] = [
  { id: 1, x: 0.07, y: -0.05, seed: 3, player: "blue", score: 10.4 },
  { id: 2, x: -0.11, y: 0.07, seed: 11, player: "red", score: 10.1 },
  { id: 3, x: 0.04, y: 0.14, seed: 19, player: "blue", score: 9.9 },
  { id: 4, x: 0.17, y: 0.1, seed: 27, player: "red", score: 9.6 },
];

/**
 * The link-preview image (WhatsApp, Instagram, search). `npm run og` screenshots #og
 * at 1200×630 into public/og.jpg. Built from the real components, so it matches the site.
 */
export default function OgImage() {
  return (
    <main className="min-h-screen bg-ink-0 p-10">
      <div id="og" className="relative h-[630px] w-[1200px] overflow-hidden bg-ink">
        <TargetRings className="absolute -bottom-[340px] -left-[220px] w-[760px] max-w-none text-bone/[0.05]" />
        <LightStrips />

        <div className="absolute top-[58px] left-[72px] flex items-center gap-4">
          <Badge className="size-[64px]" />
          <span className="eyebrow text-[14px] text-bone">Trix Arena · Shooting Academy</span>
        </div>

        <h1 className="font-display absolute top-[160px] left-[72px] font-black uppercase">
          <span className="block text-[132px] leading-[0.84]">{HERO.title[0]}</span>
          <span className="block text-[132px] leading-[0.84]">{HERO.title[1]}</span>
          <span className="mt-4 block text-[58px] leading-none font-extrabold text-red">{HERO.titleAccent}</span>
        </h1>

        <p className="data absolute bottom-[58px] left-[72px] text-[17px] tracking-[0.14em] text-mute uppercase">
          Airgun & CO₂ range · Dhanori, Pune · from {formatINR(fromPrice)}
        </p>

        <div className="absolute top-[52px] right-[-56px] size-[540px] rotate-[5deg] shadow-[0_50px_90px_-30px_rgb(0_0_0/0.95)]">
          <TargetFace holes={HOLES} />
        </div>
        <div className="absolute right-[64px] bottom-[52px] bg-red-cta px-6 py-4 text-[17px] font-semibold tracking-[0.1em] text-white uppercase [clip-path:polygon(0_0,calc(100%_-_12px)_0,100%_12px,100%_100%,12px_100%,0_calc(100%_-_12px))] [font-stretch:112%]">
          Book a lane online
        </div>
      </div>
    </main>
  );
}

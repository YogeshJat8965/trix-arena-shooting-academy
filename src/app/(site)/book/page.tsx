import type { Metadata } from "next";
import { Suspense } from "react";
import { LaneMarker } from "@/components/brand/LaneMarker";
import { TargetRings } from "@/components/brand/TargetRings";
import { pageMeta } from "@/lib/seo";
import { BookPageFlow } from "./BookPageFlow";

export const metadata: Metadata = pageMeta({
  title: "Book a lane",
  description:
    "Pick your experience, day and time, and pay online. Your lane at Trix Arena, Dhanori, is confirmed instantly.",
  path: "/book",
});

/** Full-page booking (direct links, Instagram bio, no-JS fallback for the drawer). */
export default function BookPage() {
  return (
    <section id="top" className="relative overflow-hidden pt-[calc(72px+3rem)] pb-24 sm:pt-[calc(72px+4rem)]">
      <TargetRings className="pointer-events-none absolute -top-[10%] -right-[30%] w-[90%] max-w-none text-bone/[0.045]" />
      <div className="relative mx-auto grid max-w-[1200px] gap-12 px-5 sm:px-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_560px] lg:items-start lg:px-10">
        <div className="min-w-0 lg:sticky lg:top-28">
          <LaneMarker lane={8} label="Book a lane" />
          <h1 className="font-display text-display mt-8 font-extrabold uppercase">
            Book your lane. <span className="text-mute">In about a minute.</span>
          </h1>
          <p className="text-lead mt-6 max-w-md text-mute">
            Pick an experience, a day and a time, pay online, and your Range Pass lands instantly.
          </p>
        </div>
        <div className="-mx-5 min-w-0 border-y border-steel sm:mx-0 sm:border">
          <Suspense fallback={<div className="h-[640px] animate-pulse bg-ink-2" />}>
            <BookPageFlow />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

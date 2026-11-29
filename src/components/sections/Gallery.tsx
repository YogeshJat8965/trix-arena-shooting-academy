import { LaneMarker } from "@/components/brand/LaneMarker";
import { TrixOutline } from "@/components/brand/Wordmark";
import type { PhotoKey } from "@/components/ui/Photo";
import { Reveal } from "@/components/ui/Reveal";
import { GALLERY } from "@/content/copy";
import { GalleryGrid } from "./GalleryGrid";

/** Lane 05: inside the range. */
export function Gallery() {
  return (
    <Reveal as="section" id="gallery" className="relative overflow-hidden bg-ink-0 py-16 sm:py-32">
      <TrixOutline className="pointer-events-none absolute top-10 -right-[8%] w-[70vw] text-bone/[0.05]" />
      <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        <div data-reveal="up">
          <LaneMarker lane={GALLERY.lane} label={GALLERY.label} />
        </div>
        <div className="mt-10 mb-14 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <h2 className="font-display text-display font-extrabold uppercase">
            <span className="block overflow-hidden">
              <span data-reveal="line" className="block">
                {GALLERY.title}
              </span>
            </span>
          </h2>
          <p data-reveal="up" className="text-lead text-bone/80">
            {GALLERY.intro}
          </p>
        </div>
        <GalleryGrid keys={GALLERY.order as PhotoKey[]} />
      </div>
    </Reveal>
  );
}

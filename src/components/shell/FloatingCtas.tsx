"use client";

import { usePathname } from "next/navigation";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatINR } from "@/content/packages";
import { fromPrice, whatsappHref } from "@/lib/contact";
import { useAfterHero } from "./useAfterHero";

/**
 * Phones/tablets: a sticky bottom bar (Book + WhatsApp) once the hero is behind you.
 * Desktop: a single notched WhatsApp plate, bottom right.
 * Both step aside on the booking page and over the final "Visit" section.
 */
export function FloatingCtas() {
  const pathname = usePathname();
  const after = useAfterHero();
  const show = after && pathname !== "/book";
  return (
    <>
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-steel/60 bg-ink/90 backdrop-blur-md transition-[translate,opacity] duration-500 ease-snap lg:hidden ${
          show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
        }`}
        inert={!show}
      >
        <div className="flex items-center gap-2 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ButtonLink href="/book" className="min-w-0 flex-1 px-4! tracking-[0.05em]!" size="md" icon="none">
            {/* narrow phones (< 380px): shorter, so the WhatsApp button keeps its place */}
            <span className="hidden min-[380px]:inline">Book a lane · from</span>
            <span className="min-[380px]:hidden">Book · from</span> {formatINR(fromPrice)}
          </ButtonLink>
          <a
            href={whatsappHref()}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp the range"
            className="inline-flex size-12 shrink-0 items-center justify-center border border-steel bg-ink-2 text-bone"
          >
            <WhatsAppIcon className="size-6" />
          </a>
        </div>
      </div>

      <a
        href={whatsappHref()}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp the range"
        inert={!show}
        className={`group fixed right-6 bottom-6 z-40 hidden h-13 items-center gap-0 overflow-hidden bg-ink-2 pr-3.5 pl-3.5 text-bone shadow-[0_10px_40px_-12px_rgb(0_0_0/0.8)] transition-[translate,opacity,gap] duration-500 ease-snap [clip-path:polygon(0_0,calc(100%_-_10px)_0,100%_10px,100%_100%,10px_100%,0_calc(100%_-_10px))] hover:gap-2.5 lg:inline-flex ${
          show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <WhatsAppIcon className="size-6 shrink-0" />
        <span className="eyebrow max-w-0 overflow-hidden whitespace-nowrap transition-[max-width] duration-500 ease-snap group-hover:max-w-40">
          WhatsApp us
        </span>
      </a>
    </>
  );
}

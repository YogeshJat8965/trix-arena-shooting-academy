"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TargetRings } from "@/components/brand/TargetRings";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { CloseIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { SITE } from "@/content/site";
import { telHref, whatsappHref } from "@/lib/contact";
import { LANES } from "./nav";
import { OpenStatus } from "./OpenStatus";
import { SoundToggle } from "./SoundToggle";
import { startScroll, stopScroll } from "./SmoothScroll";
import { useLaneLink } from "./useLaneLink";

gsap.registerPlugin(useGSAP);

type Props = { open: boolean; onClose: () => void; returnFocus: RefObject<HTMLButtonElement | null> };

/** Runs once the close animation has finished (a lane link's scroll). One menu per page. */
let afterClose: (() => void) | null = null;
const queueAfterClose = (fn: () => void) => {
  afterClose = fn;
};
const runAfterClose = () => {
  const fn = afterClose;
  afterClose = null;
  fn?.();
};

// The menu opens like a scope iris from the menu button (top right).
const IRIS_AT = "calc(100% - 44px) 36px";

/** Full-screen lane menu for phones and tablets. */
export function MobileMenu({ open, onClose, returnFocus }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const laneLink = useLaneLink();
  const closeThen = (then: () => void) => {
    queueAfterClose(then);
    onClose();
  };

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!mounted.current) {
        mounted.current = true;
        gsap.set(el, { visibility: "hidden" });
        return;
      }
      if (open) {
        stopScroll();
        document.documentElement.style.overflow = "hidden";
        gsap.set(el, { visibility: "visible" });
        if (reduce) {
          gsap.set(el, { clipPath: "none" });
        } else {
          gsap.fromTo(
            el,
            { clipPath: `circle(0% at ${IRIS_AT})` },
            { clipPath: `circle(150% at ${IRIS_AT})`, duration: 0.75, ease: "power3.inOut" },
          );
          gsap.fromTo(
            q(".mm-item"),
            { y: 36, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6, ease: "expo.out", stagger: 0.045, delay: 0.22 },
          );
        }
        closeBtn.current?.focus({ preventScroll: true });
      } else {
        const done = () => {
          gsap.set(el, { visibility: "hidden" });
          startScroll();
          document.documentElement.style.overflow = "";
          runAfterClose();
        };
        if (reduce) done();
        else
          gsap.to(el, {
            clipPath: `circle(0% at ${IRIS_AT})`,
            duration: 0.5,
            ease: "power3.in",
            onComplete: done,
          });
        returnFocus.current?.focus({ preventScroll: true });
      }
    },
    { scope: root, dependencies: [open] },
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      ref={root}
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      inert={!open}
      className="fixed inset-0 z-[60] flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-ink-0 xl:hidden"
      data-lenis-prevent
    >
      {/* clipped in its own box: hanging off the edges it made the menu scroll */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <TargetRings className="absolute -right-[40%] -bottom-[20%] w-[130%] text-bone/[0.05]" />
      </div>
      <div className="relative flex h-[72px] shrink-0 items-center justify-between px-5 sm:px-8">
        <span className="eyebrow text-mute">Choose your lane</span>
        <div className="flex items-center gap-2">
          <SoundToggle />
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center border border-steel text-bone"
            aria-label="Close menu"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
      </div>

      <nav aria-label="Lanes" className="relative flex-1 px-5 pt-4 sm:px-8">
        <ul className="flex flex-col">
          {LANES.map((l) => (
            <li key={l.id} className="mm-item border-b border-steel/60">
              <a
                href={`/#${l.id}`}
                onClick={laneLink(l.id, closeThen)}
                className="group flex items-baseline py-[clamp(0.3rem,1.4svh,0.875rem)]"
              >
                <span className="font-display text-[clamp(1.6rem,5.2svh,2.6rem)] leading-none font-extrabold uppercase transition-colors group-hover:text-red sm:text-[clamp(1.6rem,6svh,3.75rem)]">
                  {l.label}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="relative flex flex-col gap-[clamp(0.75rem,2svh,1.25rem)] px-5 pt-[clamp(1rem,3svh,2rem)] pb-[max(clamp(1rem,3.5svh,2rem),env(safe-area-inset-bottom))] sm:px-8">
        <div className="mm-item flex flex-wrap items-center gap-3">
          <OpenStatus />
        </div>
        <div className="mm-item flex flex-wrap gap-x-6 gap-y-2 text-bone">
          <a href={telHref()} className="inline-flex items-center gap-2">
            <PhoneIcon className="size-5 text-mute" /> {SITE.phone.primary}
          </a>
          <a href={whatsappHref()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
            <WhatsAppIcon className="size-5 text-mute" /> WhatsApp
          </a>
        </div>
        <ButtonLink href="/book" size="lg" className="mm-item w-full" onClick={onClose}>
          Book a lane
        </ButtonLink>
      </div>
    </div>
  );
}

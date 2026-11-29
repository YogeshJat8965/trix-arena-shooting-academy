"use client";

import { useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export const READY_EVENT = "trix:ready";

/**
 * True once the intro is opening onto the page (or was skipped). Sections wait for it:
 * the hero starts its entrance while the scope iris is still opening, so the iris
 * reveals a page already coming alive instead of an empty one.
 */
export function isReady() {
  if (typeof document === "undefined") return false;
  const pl = document.documentElement.dataset.pl;
  return pl === "open" || pl === "done";
}

/** Latest the intro opens, in ms from navigation start, even if the page is still loading. */
const MAX_MS = 3500;

/*
 * The intro itself is CSS so it runs from first paint, before any JavaScript loads:
 * the reticle zooms in and locks on, the range commands roll LOAD → READY → FIRE like a
 * counter (each word pushes the last one out, so two words never overlap), then the
 * centre dot breathes while the page finishes loading. Only transform and opacity are
 * animated, which the browser runs off the main thread: it stays smooth even while the
 * page's JavaScript is still downloading and starting up (slow phones).
 * Scoped to .preloader and kept next to the markup it animates.
 */
const EXPO_OUT = "cubic-bezier(.16,1,.3,1)";
const ROLL = "cubic-bezier(.65,0,.35,1)";
const INTRO_CSS = `
.preloader .pl-reticle{animation:pl-lock .9s ${EXPO_OUT} both}
.preloader .pl-word{transform:translateY(110%)}
.preloader .pl-load{animation:pl-load .72s linear forwards}
.preloader .pl-ready{animation:pl-ready 1.06s linear forwards}
.preloader .pl-fire{animation:pl-fire 1.06s linear forwards}
.preloader .pl-dot{animation:pl-pulse .45s ease-in-out 1.06s infinite alternate}
@keyframes pl-lock{0%{opacity:0;transform:scale(1.9) rotate(-50deg)}45%{opacity:1}100%{opacity:1;transform:none}}
@keyframes pl-load{0%,20.8%{transform:translateY(110%);animation-timing-function:${EXPO_OUT}}55.6%,69.4%{transform:translateY(0);animation-timing-function:${ROLL}}100%{transform:translateY(-110%)}}
@keyframes pl-ready{0%,47.2%{transform:translateY(110%);animation-timing-function:${ROLL}}67.9%,79.2%{transform:translateY(0);animation-timing-function:${ROLL}}100%{transform:translateY(-110%)}}
@keyframes pl-fire{0%,79.2%{transform:translateY(110%);animation-timing-function:${ROLL}}100%{transform:translateY(0)}}
@keyframes pl-pulse{to{transform:scale(1.9)}}
`;

const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
/** Resolves once the main thread has a quiet moment (or after `timeout` ms). */
const idle = (timeout: number) =>
  new Promise<void>((res) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => res(), { timeout });
    else setTimeout(res, 100);
  });
const twoFrames = () => new Promise<void>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));

/**
 * The intro on every full page load (in-app navigation keeps the layout, so it doesn't
 * replay). It holds on FIRE until the page has actually loaded (images, fonts; capped at
 * MAX_MS), then a muzzle flash and the overlay opens like a scope iris straight onto a
 * finished page. Skipped for reduced motion (an inline script in the root layout marks
 * <html data-pl="done"> before paint). A CSS failsafe removes it if JavaScript never runs.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const html = document.documentElement;
      const announce = () => {
        if (html.dataset.pl !== "done") html.dataset.pl = "open";
        window.dispatchEvent(new Event(READY_EVENT));
      };
      if (html.dataset.pl === "done") {
        announce();
        return;
      }
      const q = gsap.utils.selector(el);
      let dead = false;

      const fire = el.querySelector(".pl-fire");
      const anim = fire?.getAnimations?.()[0];
      const introDone = anim
        ? anim.finished.then(
            () => undefined,
            () => undefined,
          )
        : wait(1100);
      const pageLoaded = new Promise<void>((res) => {
        if (document.readyState === "complete") res();
        else window.addEventListener("load", () => res(), { once: true });
      });
      const fontsReady = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
      const cap = wait(Math.max(0, MAX_MS - performance.now()));

      // Loaded isn't quiet: right after `load` React finishes hydrating, links prefetch and
      // ScrollTrigger re-measures the page. Opening during that stutters on phones, so
      // wait for an idle moment, then two clean frames, and only then open.
      Promise.race([Promise.all([introDone, pageLoaded, fontsReady]).then(() => idle(700)), cap])
        .then(twoFrames)
        .then(() => {
          if (dead) return;
          const dot = el.querySelector<HTMLElement>(".pl-dot");
          if (dot) dot.style.animation = "none";
          // muzzle flash, then the scope iris opens (just past the corners, evenly paced);
          // the page starts its entrance as the iris begins to open
          gsap
            .timeline({
              onComplete: () => {
                html.dataset.pl = "done";
              },
            })
            .to(q(".pl-flash"), { opacity: 0.12, duration: 0.04 }, 0)
            .to(q(".pl-flash"), { opacity: 0, duration: 0.22 }, 0.04)
            .to(q(".pl-center"), { scale: 0.9, opacity: 0, duration: 0.25, ease: "power2.in" }, 0.04)
            .to(el, { "--hole": "80vmax", duration: 0.8, ease: "power2.inOut" }, 0.06)
            .call(announce, [], 0.16)
            .set(el, { display: "none" });
        });
      return () => {
        dead = true;
      };
    },
    { scope: root },
  );

  const mask = "radial-gradient(circle at 50% 50%, transparent var(--hole), #000 calc(var(--hole) + 1px))";
  return (
    <div
      ref={root}
      aria-hidden
      className="preloader fixed inset-0 z-[90] flex items-center justify-center bg-ink-0"
      style={{ "--hole": "0vmax", maskImage: mask, WebkitMaskImage: mask } as CSSProperties}
    >
      <style>{INTRO_CSS}</style>
      <div className="pl-center relative flex flex-col items-center gap-8">
        <div className="relative size-28">
          <svg viewBox="-60 -60 120 120" className="pl-reticle size-full text-bone/70">
            <circle r="44" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M0 -58V-30M58 0H30M0 58V30M-58 0H-30" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <span className="pl-dot absolute top-1/2 left-1/2 -mt-[2.5px] -ml-[2.5px] size-[5px] rounded-full bg-red" />
        </div>
        <div className="relative h-[1.05em] overflow-hidden font-stencil text-6xl leading-none font-extrabold uppercase sm:text-7xl">
          <span className="pl-word pl-load absolute inset-x-0 text-center text-bone">Load</span>
          <span className="pl-word pl-ready absolute inset-x-0 text-center text-bone">Ready</span>
          <span className="pl-word pl-fire absolute inset-x-0 text-center text-red">Fire</span>
          <span className="invisible">Ready</span>
        </div>
        <span className="eyebrow text-mute">Trix Arena · Lane check</span>
      </div>
      <div className="pl-flash pointer-events-none absolute inset-0 bg-bone opacity-0" />
    </div>
  );
}

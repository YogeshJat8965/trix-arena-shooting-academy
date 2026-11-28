"use client";

import { useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(DrawSVGPlugin, useGSAP);

export const READY_EVENT = "trix:ready";

/** True once the preloader has finished (or was skipped). Sections wait for it. */
export function isReady() {
  return typeof document !== "undefined" && document.documentElement.dataset.pl === "done";
}

/**
 * First-visit intro, about 1.6 s: a reticle draws, the range commands run
 * LOAD → READY → FIRE, a muzzle flash, then the overlay opens like a scope iris onto
 * the page. Once per session; skipped for reduced motion (an inline script in the root
 * layout marks <html data-pl="done"> before paint, so returning visitors never see a
 * flash of it). A CSS failsafe removes it if JavaScript never runs.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const html = document.documentElement;
      const finish = () => {
        html.dataset.pl = "done";
        window.dispatchEvent(new Event(READY_EVENT));
      };
      if (html.dataset.pl === "done") {
        finish();
        return;
      }
      try {
        sessionStorage.setItem("trix:pl", "1");
      } catch {
        /* ignore */
      }
      const q = gsap.utils.selector(el);
      const words = q(".pl-word");
      gsap.set(words, { yPercent: 110 });
      const tl = gsap.timeline({ onComplete: finish });
      tl.from(q(".pl-ring"), { drawSVG: 0, duration: 0.55, ease: "power2.inOut" }, 0)
        .from(q(".pl-tick"), { drawSVG: 0, duration: 0.3, ease: "expo.out", stagger: 0.05 }, 0.2)
        .to(words[0], { yPercent: 0, duration: 0.22, ease: "expo.out" }, 0.18)
        .to(words[0], { yPercent: -110, duration: 0.18, ease: "expo.in" }, 0.5)
        .to(words[1], { yPercent: 0, duration: 0.22, ease: "expo.out" }, 0.58)
        .to(words[1], { yPercent: -110, duration: 0.18, ease: "expo.in" }, 0.88)
        .to(words[2], { yPercent: 0, duration: 0.18, ease: "expo.out" }, 0.96)
        .to(q(".pl-flash"), { opacity: 0.22, duration: 0.04 }, 1.14)
        .to(q(".pl-flash"), { opacity: 0, duration: 0.3 }, 1.18)
        .to(q(".pl-center"), { scale: 0.9, opacity: 0, duration: 0.25, ease: "power2.in" }, 1.18)
        .to(el, { "--hole": "160vmax", duration: 0.65, ease: "power3.in" }, 1.16)
        .set(el, { display: "none" });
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
      <div className="pl-center relative flex flex-col items-center gap-8">
        <svg viewBox="-60 -60 120 120" className="size-28 text-bone/70">
          <circle
            className="pl-ring"
            r="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            transform="rotate(-90)"
          />
          <g stroke="currentColor" strokeWidth="1.2">
            <path className="pl-tick" d="M0 -58V-30" />
            <path className="pl-tick" d="M58 0H30" />
            <path className="pl-tick" d="M0 58V30" />
            <path className="pl-tick" d="M-58 0H-30" />
          </g>
          <circle r="2.4" className="fill-red" />
        </svg>
        <div className="relative h-[1.05em] overflow-hidden font-stencil text-6xl leading-none font-extrabold uppercase sm:text-7xl">
          <span className="pl-word absolute inset-x-0 text-center text-bone">Load</span>
          <span className="pl-word absolute inset-x-0 text-center text-bone">Ready</span>
          <span className="pl-word absolute inset-x-0 text-center text-red">Fire</span>
          <span className="invisible">Ready</span>
        </div>
        <span className="eyebrow text-mute">Trix Arena · Lane check</span>
      </div>
      <div className="pl-flash pointer-events-none absolute inset-0 bg-bone opacity-0" />
    </div>
  );
}

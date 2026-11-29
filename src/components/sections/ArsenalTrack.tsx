"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { READY_EVENT, isReady } from "@/components/shell/Preloader";
import { SwipeHint } from "@/components/ui/SwipeHint";

gsap.registerPlugin(DrawSVGPlugin, ScrollTrigger, useGSAP);

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The line-up track. Desktop: the section pins and scroll drives the panels sideways,
 * with a HUD showing progress. Phones/tablets: a native snap carousel. Everywhere, each
 * gun draws itself in whenever it comes into view (linework → body → callouts).
 * Panels are server-rendered children; this only animates them.
 */
export function ArsenalTrack({ children, count }: { children: ReactNode; count: number }) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const idx = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const rootEl = root.current;
        const tr = track.current;
        if (!rootEl || !tr) return;
        const distance = () => Math.max(0, tr.scrollWidth - rootEl.clientWidth);
        gsap.to(tr, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: rootEl,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            // settle on whole panels: one gun per screen
            snap: {
              snapTo: 1 / Math.max(1, count - 1),
              inertia: false, // nearest panel, never fling past guns
              duration: { min: 0.2, max: 0.6 },
              delay: 0.08,
              ease: "power2.inOut",
            },
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
              if (idx.current)
                idx.current.textContent = pad(Math.min(count, Math.floor(self.progress * count * 0.999) + 1));
            },
          },
        });

        return () => gsap.set(tr, { clearProps: "transform" });
      });

      // Every time a gun comes into view (scrolling down or up, swiping, the desktop
      // track sliding sideways) its linework draws, the body fills, then the callouts
      // point in. Once it is fully out of view it re-arms. One observer covers phones
      // and desktop: it sees the track's transform as well as native scrolling.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tr = track.current;
        if (!tr) return;
        const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", tr);
        // Arming measures every line of a drawing (DrawSVG), which is real work: it's done
        // lazily, never during page load. Panels arm one per idle moment after the intro,
        // or right before they play, and re-arm once they've left the screen.
        const ctl = new Map<Element, { play: () => void; arm: () => void; armIfIdle: () => void }>();
        const everything: Element[] = [];
        for (const panel of panels) {
          const q = (sel: string) => Array.from(panel.querySelectorAll(sel));
          const ink = q("[data-gun-ink] path");
          const body = q("[data-gun-body]");
          const dots = q("[data-callout-dot]");
          const lines = q("[data-callout-line]");
          const labels = q("[data-callout-label]");
          everything.push(...ink, ...body, ...dots, ...lines, ...labels);
          let shown = false;
          let armed = false;
          let tl: gsap.core.Timeline | null = null;
          const arm = () => {
            if (armed) return;
            armed = true;
            shown = false;
            tl?.kill();
            gsap.set(ink, { drawSVG: "0%" });
            gsap.set(body, { opacity: 0 });
            gsap.set(dots, { scale: 0 });
            gsap.set(lines, { drawSVG: "0%" });
            gsap.set(labels, { opacity: 0, y: 8 });
          };
          const play = () => {
            if (shown) return;
            arm();
            armed = false;
            shown = true;
            tl = gsap
              .timeline()
              .to(ink, { drawSVG: "100%", duration: 1, ease: "power2.inOut", stagger: 0.025 }, 0)
              .to(body, { opacity: 1, duration: 0.7, ease: "power1.out" }, 0.6)
              .to(dots, { scale: 1, duration: 0.35, ease: "back.out(3)", stagger: 0.12 }, 0.9)
              .to(lines, { drawSVG: "100%", duration: 0.5, ease: "power2.out", stagger: 0.12 }, 1.05)
              .to(labels, { opacity: 1, y: 0, duration: 0.45, ease: "expo.out", stagger: 0.12 }, 1.35);
          };
          const stage = panel.querySelector("[data-stage]") ?? panel;
          ctl.set(stage, { play, arm: () => shown && arm(), armIfIdle: () => !shown && arm() });
        }
        const io = new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              const c = ctl.get(e.target);
              if (!c) continue;
              if (e.intersectionRatio >= 0.5) c.play();
              else if (!e.isIntersecting) c.arm();
            }
          },
          { threshold: [0, 0.5] },
        );
        ctl.forEach((_, el) => io.observe(el));

        // pre-arm off-screen panels in idle time, once the intro and the hero entrance are done
        let timer = 0;
        let cancelled = false;
        const later = (fn: () => void) => {
          if (cancelled) return;
          if (typeof requestIdleCallback === "function") requestIdleCallback(fn, { timeout: 2000 });
          else timer = window.setTimeout(fn, 200);
        };
        const queue = [...ctl.values()];
        const next = () => {
          const c = queue.shift();
          if (!c || cancelled) return;
          c.armIfIdle();
          later(next);
        };
        const start = () => {
          timer = window.setTimeout(() => later(next), 2200);
        };
        if (isReady()) start();
        else window.addEventListener(READY_EVENT, start, { once: true });

        return () => {
          window.removeEventListener(READY_EVENT, start);
          cancelled = true;
          clearTimeout(timer);
          io.disconnect();
          gsap.killTweensOf(everything);
          gsap.set(everything, { clearProps: "opacity,transform,strokeDasharray,strokeDashoffset" });
        };
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative lg:h-[100svh] lg:overflow-hidden">
      <div
        ref={track}
        tabIndex={0}
        aria-label="The line-up. Swipe or scroll sideways."
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:px-8 lg:h-full lg:w-max lg:snap-none lg:gap-0 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {children}
      </div>
      <SwipeHint count={count} className="mt-1 px-5 sm:px-8" />

      {/* HUD (desktop) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-8 hidden items-center gap-5 pr-[max(7rem,calc((100vw-1440px)/2+7rem))] pl-[max(2.5rem,calc((100vw-1440px)/2+2.5rem))] lg:flex"
      >
        <span className="eyebrow text-mute">
          <span className="text-red">Lane 02</span> · Arsenal
        </span>
        <span className="data text-sm text-bone">
          <span ref={idx}>01</span>
          <span className="text-mute"> / {pad(count)}</span>
        </span>
        <span className="relative h-px flex-1 bg-steel">
          <span ref={bar} className="absolute inset-0 origin-left scale-x-0 bg-red" />
        </span>
        <span className="eyebrow text-mute">Scroll →</span>
      </div>
    </div>
  );
}

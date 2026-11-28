"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(DrawSVGPlugin, ScrollTrigger, useGSAP);

/**
 * Drives "How it works": each command lights up as it crosses the middle of the screen,
 * and the pellet's trajectory draws down the list with the scroll. Steps ship "active"
 * in the HTML (readable without JS / with reduced motion); this dims them first.
 */
export function HowMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = root.current;
      if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]", el);
      // A step is lit once its top has crossed 62% of the viewport. Decided from position on
      // every update (not enter/leave events), so fast scrolls and jumps can't skip a step.
      const light = () => {
        const line = window.innerHeight * 0.62;
        steps.forEach((s) => s.toggleAttribute("data-active", s.getBoundingClientRect().top < line));
      };
      light();
      ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top", onUpdate: light, onRefresh: light });
      const traj = el.querySelector("[data-traj]");
      if (traj) {
        gsap.fromTo(
          traj,
          { drawSVG: "0%" },
          {
            drawSVG: "100%",
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 60%", end: "bottom 55%", scrub: 0.5 },
          },
        );
      }
    },
    { scope: root },
  );
  return (
    <div ref={root} className="relative">
      {children}
    </div>
  );
}

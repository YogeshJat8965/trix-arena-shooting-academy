"use client";

import { useId, useRef } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { useGSAP } from "@gsap/react";
import { BadgeArt, type BadgePaint } from "./Badge";

gsap.registerPlugin(DrawSVGPlugin, useGSAP);

// Rifle axis (from the trace): barrels sit 27.3° off horizontal.
const AXIS = { x: Math.cos((27.3 * Math.PI) / 180), y: Math.sin((27.3 * Math.PI) / 180) };
const SLIDE = 170; // badge units each rifle travels before locking in

type Props = {
  className?: string;
  paint?: BadgePaint;
  title?: string;
  /** Change this number to replay the intro. */
  replayKey?: number;
  delay?: number;
  /** Metallic sweep at the end (gradient paint only). */
  glint?: boolean;
  onComplete?: () => void;
};

/**
 * Badge intro: rings draw (alternating direction), ticks lock in from outside, the two
 * rifles slide along their own axes and cross with a small impact, glyphs stagger in,
 * then a metallic glint sweeps across. Reduced motion: shows the final state.
 */
export function BadgeAnimated({
  className = "",
  paint = "gradient",
  title,
  replayKey = 0,
  delay = 0,
  glint = true,
  onComplete,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const id = `ba${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const showGlint = glint && paint === "gradient";

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      gsap.set(el, { autoAlpha: 1 });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        onComplete?.();
        return;
      }
      const svg = q("svg")[0];
      const tl = gsap.timeline({ delay, onComplete });
      tl.from(q(".b-ring-outer"), { drawSVG: 0, duration: 1.05, ease: "power2.inOut" }, 0)
        .from(q(".b-ring-b"), { drawSVG: 0, duration: 0.95, ease: "power2.inOut" }, 0.12)
        .from(q(".b-ring-a"), { drawSVG: 0, duration: 0.85, ease: "power2.inOut" }, 0.24)
        .from(q(".b-tick"), { drawSVG: 0, duration: 0.42, ease: "expo.out", stagger: 0.07 }, 0.55)
        .from(
          q(".b-rifle-left"),
          { x: -AXIS.x * SLIDE, y: AXIS.y * SLIDE, opacity: 0, duration: 0.75, ease: "expo.out" },
          0.72,
        )
        .from(
          q(".b-rifle-right"),
          { x: AXIS.x * SLIDE, y: AXIS.y * SLIDE, opacity: 0, duration: 0.75, ease: "expo.out" },
          0.72,
        )
        // impact: the whole badge takes a tiny hit as the rifles lock
        .to(svg, { scale: 1.025, duration: 0.07, ease: "power1.out", transformOrigin: "50% 50%" }, 0.98)
        .to(svg, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.45)" }, 1.05)
        .from(
          q(".b-glyph"),
          {
            opacity: 0,
            scale: 0.55,
            transformOrigin: "50% 50%",
            duration: 0.45,
            ease: "back.out(2.2)",
            stagger: 0.022,
          },
          1.0,
        );
      if (showGlint) {
        tl.fromTo(
          q(".b-glint"),
          { backgroundPosition: "160% 0" },
          { backgroundPosition: "-60% 0", duration: 1.1, ease: "power2.inOut" },
          1.55,
        );
      }
    },
    { scope: root, dependencies: [replayKey], revertOnUpdate: true },
  );

  return (
    <div ref={root} data-badge-anim className={`relative ${className}`} style={{ visibility: "hidden" }}>
      <BadgeArt idPrefix={id} paint={paint} title={title} className="block h-full w-full overflow-visible" />
      {showGlint && (
        <div
          aria-hidden
          className="b-glint pointer-events-none absolute inset-0 mix-blend-soft-light"
          style={{
            backgroundImage: "linear-gradient(105deg, transparent 40%, rgb(255 255 255 / 0.9) 50%, transparent 60%)",
            backgroundSize: "250% 100%",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "160% 0",
            maskImage: "url(/brand/badge-white.svg)",
            WebkitMaskImage: "url(/brand/badge-white.svg)",
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
        />
      )}
      <noscript>
        <style>{`[data-badge-anim]{visibility:visible!important}`}</style>
      </noscript>
    </div>
  );
}

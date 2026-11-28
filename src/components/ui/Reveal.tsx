"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Scroll-in choreography for server-rendered sections. Mark children with:
 *  data-reveal="line"  heading line rising out of an overflow-hidden mask
 *  data-reveal="up"    fade + rise (default)
 *  data-reveal="card"  dealt in like a ticket: rise + a slight alternating tilt
 * Content is visible without JavaScript and for reduced motion.
 */
export function Reveal({
  children,
  className,
  as: Tag = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  id?: string;
}) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", root.current);
      if (!items.length) return;
      const from = (el: HTMLElement, i: number) => {
        const kind = el.dataset.reveal;
        if (kind === "line") return { yPercent: 108 };
        if (kind === "card") return { y: 80, opacity: 0, rotation: i % 2 ? 1.6 : -1.6 };
        return { y: 28, opacity: 0 };
      };
      const hide = (el: HTMLElement) => {
        gsap.killTweensOf(el);
        gsap.set(el, from(el, items.indexOf(el)));
      };
      const show = (batch: Element[]) =>
        gsap.to(batch, {
          y: 0,
          yPercent: 0,
          opacity: 1,
          rotation: 0,
          duration: 1,
          ease: "expo.out",
          stagger: 0.08,
          overwrite: true,
        });
      items.forEach(hide);
      // plays every time an item comes into view, from either direction...
      ScrollTrigger.batch(items, { start: "top 88%", end: "bottom 12%", onEnter: show, onEnterBack: show });
      // ...and quietly re-arms once it's fully off-screen, so the next visit replays it
      items.forEach((el) =>
        ScrollTrigger.create({
          trigger: el,
          start: "top bottom",
          end: "bottom top",
          onLeave: () => hide(el),
          onLeaveBack: () => hide(el),
        }),
      );
    },
    { scope: root },
  );
  return (
    <Tag ref={root} className={className} id={id}>
      {children}
    </Tag>
  );
}

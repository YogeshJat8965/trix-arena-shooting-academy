"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

export const HEADER_OFFSET = -80;

let instance: Lenis | null = null;

/** Smooth-scroll to an element, selector or y. Falls back to native scrolling. */
export function scrollToTarget(target: string | HTMLElement | number, offset = HEADER_OFFSET) {
  if (instance) {
    // Lenis already subtracts the page's scroll-padding-top (the header height), so only
    // pass what differs from it. force: also runs while scrolling is paused.
    const extra = typeof target === "number" ? offset : offset - HEADER_OFFSET; // padding applies to elements only
    instance.scrollTo(target, { offset: extra, duration: 1.25, force: true });
    return;
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" });
    return;
  }
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (el instanceof HTMLElement) {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }
}

export function stopScroll() {
  instance?.stop();
}
export function startScroll() {
  instance?.start();
}

/**
 * Lenis smooth scrolling on wheel/trackpad (touch keeps native momentum), driven by
 * GSAP's ticker so ScrollTrigger animations stay in lockstep. Off for reduced motion.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.11, anchors: true, stopInertiaOnNavigate: true });
    instance = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      instance = null;
    };
  }, []);
  return null;
}

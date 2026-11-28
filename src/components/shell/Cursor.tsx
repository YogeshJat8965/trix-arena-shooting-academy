"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const LOCKABLE = 'a[href], button:not([disabled]), [data-cursor="lock"], summary, label[for], select';
const HIDE = '[data-cursor="none"], input, textarea, [contenteditable="true"]';
const PAD = 6;

/**
 * Crosshair cursor for mouse users. A fine ring trails the pointer; over anything
 * clickable it turns into red viewfinder brackets that lock onto the element's box.
 * Off for touch, pens and reduced motion (the native cursor stays).
 */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const dot = el.querySelector<HTMLElement>(".c-dot")!;
    const ring = el.querySelector<HTMLElement>(".c-ring")!;
    const box = el.querySelector<HTMLElement>(".c-box")!;
    document.documentElement.classList.add("has-cursor");

    const dx = gsap.quickTo(dot, "x", { duration: 0.06, ease: "power2.out" });
    const dy = gsap.quickTo(dot, "y", { duration: 0.06, ease: "power2.out" });
    const rx = gsap.quickTo(ring, "x", { duration: 0.32, ease: "power3.out" });
    const ry = gsap.quickTo(ring, "y", { duration: 0.32, ease: "power3.out" });

    let locked: Element | null = null;
    let shown = false;
    let hiddenByTarget = false;

    const setVisible = (v: boolean) => {
      if (v === shown) return;
      shown = v;
      gsap.to(el, { autoAlpha: v ? 1 : 0, duration: 0.2 });
    };
    const lockTo = (t: Element, instant = false) => {
      const r = t.getBoundingClientRect();
      gsap.to(box, {
        x: r.left - PAD,
        y: r.top - PAD,
        width: r.width + PAD * 2,
        height: r.height + PAD * 2,
        opacity: 1,
        duration: instant ? 0 : 0.38,
        ease: "expo.out",
        overwrite: true,
      });
      gsap.to(ring, { scale: 0.35, opacity: 0, duration: 0.25, overwrite: "auto" });
    };
    const unlock = () => {
      gsap.to(box, { opacity: 0, duration: 0.18, overwrite: true });
      gsap.to(ring, { scale: 1, opacity: 1, duration: 0.3, overwrite: "auto" });
    };

    // First known position snaps (no slide in from the corner); later ones trail.
    let placed = false;
    const moveTo = (x: number, y: number) => {
      if (!placed) {
        placed = true;
        gsap.set([dot, ring], { x, y });
      }
      dx(x);
      dy(y);
      rx(x);
      ry(y);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      moveTo(e.clientX, e.clientY);
      // re-checked on every move: an element can start or stop drawing its own cursor
      // (the practice target only does while its scope is up)
      hiddenByTarget = !!(e.target as Element | null)?.closest?.(HIDE);
      setVisible(!hiddenByTarget);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      moveTo(e.clientX, e.clientY);
      const target = e.target as Element;
      hiddenByTarget = !!target.closest(HIDE);
      setVisible(!hiddenByTarget);
      const t = hiddenByTarget ? null : target.closest(LOCKABLE);
      if (t === locked) return;
      locked = t;
      if (t) lockTo(t);
      else unlock();
    };
    const onScroll = () => locked && lockTo(locked, true);
    const onDown = () =>
      gsap.fromTo([ring, box], { scale: 0.88 }, { scale: 1, duration: 0.35, ease: "elastic.out(1, 0.5)" });
    const onLeave = (e: MouseEvent) => !e.relatedTarget && setVisible(false);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("mouseout", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  return (
    <div ref={root} aria-hidden className="cursor-layer pointer-events-none invisible fixed inset-0 z-[95] opacity-0">
      <div className="c-box absolute top-0 left-0 size-0 opacity-0">
        <span className="absolute top-0 left-0 size-2.5 border-t-2 border-l-2 border-red" />
        <span className="absolute top-0 right-0 size-2.5 border-t-2 border-r-2 border-red" />
        <span className="absolute bottom-0 left-0 size-2.5 border-b-2 border-l-2 border-red" />
        <span className="absolute right-0 bottom-0 size-2.5 border-r-2 border-b-2 border-red" />
      </div>
      <svg className="c-ring absolute -top-[17px] -left-[17px] size-[34px] text-bone/80" viewBox="0 0 34 34">
        <circle cx="17" cy="17" r="11" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M17 1V8M17 26V33M1 17H8M26 17H33" stroke="currentColor" strokeWidth="1" />
      </svg>
      <span className="c-dot absolute -top-[2px] -left-[2px] size-1 rounded-full bg-red" />
    </div>
  );
}

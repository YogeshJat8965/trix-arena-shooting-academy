"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon } from "./icons";

/**
 * Phones/tablets: tells people a row of cards scrolls sideways. Sits right after the
 * scrolling row (its previous sibling) and shows
 *   - one dot per card, the current one stretched red (tap a dot to jump there)
 *   - a "Swipe →" label with a drifting arrow
 * and, the first time the row comes into view, gives it a small nudge left and back.
 * Hidden from lg up, where those rows are grids / a pinned track.
 */
export function SwipeHint({ count, className = "" }: { count: number; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const scroller = () => root.current?.previousElementSibling as HTMLElement | null;
  const cards = (s: HTMLElement) => Array.from(s.children) as HTMLElement[];

  useEffect(() => {
    const s = scroller();
    if (!s) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const box = s.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      let best = 0;
      let bestD = Infinity;
      cards(s).forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      setActive(best);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    s.addEventListener("scroll", onScroll, { passive: true });
    update();

    // one nudge, the first time the row is properly on screen
    const timers: number[] = [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        if (reduce || s.scrollLeft > 4 || s.scrollWidth <= s.clientWidth) return;
        timers.push(
          window.setTimeout(() => {
            s.scrollTo({ left: 70, behavior: "smooth" });
            timers.push(
              window.setTimeout(() => {
                if (s.scrollLeft < 90) s.scrollTo({ left: 0, behavior: "smooth" });
              }, 650),
            );
          }, 450),
        );
      },
      { threshold: 0.6 },
    );
    io.observe(s);
    return () => {
      s.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, []);

  const goTo = (i: number) => {
    const s = scroller();
    const c = s && cards(s)[i];
    if (!s || !c) return;
    const box = s.getBoundingClientRect();
    const r = c.getBoundingClientRect();
    s.scrollTo({ left: s.scrollLeft + (r.left + r.width / 2) - (box.left + box.width / 2), behavior: "smooth" });
  };

  return (
    <div ref={root} className={`flex items-center justify-between gap-4 lg:hidden ${className}`}>
      <div className="-ml-1.5 flex items-center">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Show ${i + 1} of ${count}`}
            aria-current={i === active ? "true" : undefined}
            className="flex h-8 items-center px-1.5"
          >
            <span
              className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-snap ${
                i === active ? "w-6 bg-red" : "w-1.5 bg-steel"
              }`}
            />
          </button>
        ))}
      </div>
      <span aria-hidden className="eyebrow inline-flex items-center gap-2 text-mute">
        Swipe
        <ArrowRightIcon className="swipe-arrow size-4 text-red" />
      </span>
    </div>
  );
}

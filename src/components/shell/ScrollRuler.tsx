"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const STEPS = Array.from({ length: 21 }, (_, i) => i);

/**
 * The page as a 10 m lane: a ruler on the right edge whose marker shows how far you are
 * from the target (bottom of the page). Desktop only, home page only. Updated straight
 * through refs, no React re-renders while scrolling.
 */
export function ScrollRuler() {
  const pathname = usePathname();
  const track = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      const h = track.current?.clientHeight ?? 0;
      if (marker.current) marker.current.style.transform = `translate3d(0, ${p * h}px, 0)`;
      if (readout.current) readout.current.textContent = `${(10 - p * 10).toFixed(1)}M`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  if (pathname !== "/") return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed top-1/2 right-4 z-30 hidden h-[44vh] w-12 -translate-y-1/2 opacity-70 2xl:block"
    >
      <div ref={track} className="absolute inset-y-0 left-0 w-px bg-steel" />
      {STEPS.map((i) => {
        const major = i % 2 === 0;
        return (
          <div
            key={i}
            className="absolute left-0 flex -translate-y-1/2 items-center gap-1.5"
            style={{ top: `${i * 5}%` }}
          >
            <span className={`h-px bg-steel ${major ? "w-3" : "w-1.5"}`} />
            {major && <span className="data text-[9px] text-mute">{10 - i / 2}M</span>}
          </div>
        );
      })}
      <div ref={marker} className="absolute top-0 right-full flex -translate-y-1/2 items-center will-change-transform">
        <span ref={readout} className="data mr-1 rounded-tag bg-red-cta px-1 py-0.5 text-[9px] text-white">
          10.0M
        </span>
        <svg viewBox="0 0 10 10" className="size-2.5 text-red">
          <path d="M0 0L10 5L0 10Z" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

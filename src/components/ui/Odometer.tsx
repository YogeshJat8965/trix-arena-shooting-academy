"use client";

import { useEffect, useRef } from "react";

const DIGITS = "0123456789".split("");

/**
 * Price that rolls into place like a slot counter when it scrolls into view.
 * Server HTML already shows the final number (readable without JS); on mount the
 * columns are parked on 0 and roll once visible. Reduced motion: no roll.
 */
export function Odometer({
  value,
  prefix = "₹",
  className = "",
}: {
  value: number;
  prefix?: string;
  className?: string;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const text = value.toLocaleString("en-IN");

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.odo = "armed";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        // next frame so the parked position paints before the transition starts
        requestAnimationFrame(() => requestAnimationFrame(() => (el.dataset.odo = "run")));
        io.disconnect();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  let col = 0;
  return (
    <span
      ref={root}
      className={`data inline-flex items-baseline ${className}`}
      aria-label={`${prefix}${text}`}
      role="img"
    >
      <span aria-hidden>{prefix}</span>
      {text.split("").map((ch, i) => {
        if (!/\d/.test(ch))
          return (
            <span key={i} aria-hidden>
              {ch}
            </span>
          );
        const d = Number(ch);
        const delay = col++ * 0.09;
        return (
          <span key={i} aria-hidden className="relative inline-block h-[1em] overflow-hidden leading-none">
            <span
              className="odo-col flex flex-col"
              style={{ transform: `translateY(-${d * 10}%)`, transitionDelay: `${delay}s` }}
            >
              {DIGITS.map((n) => (
                <span key={n} className="h-[1em] leading-none">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

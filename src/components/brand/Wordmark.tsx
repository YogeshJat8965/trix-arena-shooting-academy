import { useId } from "react";
import { BRAND_GRADIENT, WORDMARK } from "./logo-data";
import { Badge, type BadgePaint } from "./Badge";

type WordmarkProps = {
  paint?: BadgePaint;
  className?: string;
  title?: string;
};

/** The TRIX wordmark (traced from the client logo; custom letterforms). */
export function Wordmark({ paint = "gradient", className, title = "Trix" }: WordmarkProps) {
  const id = `wm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const fill = paint === "gradient" ? `url(#${id})` : paint;
  return (
    <svg
      viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {paint === "gradient" && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={WORDMARK.width} y2="0">
            {BRAND_GRADIENT.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        </defs>
      )}
      <path d={WORDMARK.d} fill={fill} fillRule="evenodd" />
    </svg>
  );
}

/** Outlined wordmark: a background motif (huge, hairline, low contrast). */
export function TrixOutline({ className, strokeWidth = 1 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox={`-4 -4 ${WORDMARK.width + 8} ${WORDMARK.height + 8}`}
      className={className}
      aria-hidden
      focusable="false"
    >
      <path
        d={WORDMARK.d}
        fill="none"
        fillRule="evenodd"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

type LockupProps = {
  className?: string;
  /** "full": badge + wordmark + caption. "compact": badge + wordmark (navbar). */
  variant?: "full" | "compact";
  paint?: BadgePaint;
};

/** Horizontal lockup: badge, TRIX wordmark, and "Arena Shooting Academy" caption. */
export function Lockup({ className = "", variant = "full", paint = "gradient" }: LockupProps) {
  return (
    <div
      className={`inline-flex items-center gap-[0.32em] ${className}`}
      role="img"
      aria-label="Trix Arena Shooting Academy"
    >
      <Badge paint={paint} className="h-[1.6em] w-[1.6em] shrink-0" />
      <div className="flex flex-col gap-[0.12em]">
        <Wordmark paint={paint} className="h-[0.78em] w-auto" title="" />
        {variant === "full" && (
          <span className="font-mono text-[0.17em] leading-none tracking-[0.34em] text-mute uppercase" aria-hidden>
            Arena · Shooting Academy
          </span>
        )}
      </div>
    </div>
  );
}

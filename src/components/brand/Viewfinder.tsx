import type { CSSProperties, ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  /** Distance the brackets sit outside the box at rest (px). They tighten on hover. */
  offset?: number;
  /** Bracket arm length (px). */
  arm?: number;
  /** Colour classes for rest / locked (hover, focus-within) states. */
  tone?: "ink" | "paper";
};

/**
 * Viewfinder corner brackets around any box. On hover or keyboard focus they close in
 * and turn red: "target locked". Pure CSS, server-safe.
 */
export function Viewfinder({ children, className = "", offset = 10, arm = 16, tone = "ink" }: Props) {
  const rest = tone === "ink" ? "border-bone/45" : "border-paper-ink/45";
  const corner = `pointer-events-none absolute size-(--vf-arm) ${rest} transition-[top,right,bottom,left,border-color] duration-300 ease-snap group-hover/vf:border-red group-focus-within/vf:border-red`;
  const style = { "--vf-off": `${-offset}px`, "--vf-arm": `${arm}px` } as CSSProperties;
  return (
    <div className={`group/vf relative ${className}`} style={style}>
      {children}
      <span
        aria-hidden
        className={`${corner} top-(--vf-off) left-(--vf-off) border-t-2 border-l-2 group-hover/vf:top-1.5 group-hover/vf:left-1.5 group-focus-within/vf:top-1.5 group-focus-within/vf:left-1.5`}
      />
      <span
        aria-hidden
        className={`${corner} top-(--vf-off) right-(--vf-off) border-t-2 border-r-2 group-hover/vf:top-1.5 group-hover/vf:right-1.5 group-focus-within/vf:top-1.5 group-focus-within/vf:right-1.5`}
      />
      <span
        aria-hidden
        className={`${corner} bottom-(--vf-off) left-(--vf-off) border-b-2 border-l-2 group-hover/vf:bottom-1.5 group-hover/vf:left-1.5 group-focus-within/vf:bottom-1.5 group-focus-within/vf:left-1.5`}
      />
      <span
        aria-hidden
        className={`${corner} right-(--vf-off) bottom-(--vf-off) border-r-2 border-b-2 group-hover/vf:right-1.5 group-hover/vf:bottom-1.5 group-focus-within/vf:right-1.5 group-focus-within/vf:bottom-1.5`}
      />
    </div>
  );
}

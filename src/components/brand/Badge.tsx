import { useId } from "react";
import { BADGE, BRAND_GRADIENT, RIFLE_LEFT, RIFLE_RIGHT, TEXT_BOTTOM, TEXT_TOP } from "./logo-data";

export type BadgePaint = "gradient" | (string & {});

type BadgeArtProps = {
  /** "gradient" (brand blue→red) or any CSS colour, e.g. "currentColor". */
  paint?: BadgePaint;
  /** Accessible name. Omit when the badge is decorative. */
  title?: string;
  className?: string;
  /** Unique id prefix (gradient and mask ids). */
  idPrefix: string;
  /** Hide the circular text: emblem only (rings, ticks, rifles). */
  emblemOnly?: boolean;
};

const C = 500;
const { outerRing, ringA, ringB, ticks } = BADGE;

/**
 * A full circle as a path starting at 12 o'clock. Paths instead of <circle transform>:
 * a userSpaceOnUse gradient follows the element's transform, so a rotated circle would
 * get a rotated gradient.
 */
function ringPath(r: number, clockwise: boolean) {
  const s = clockwise ? 1 : 0;
  return `M${C} ${C - r}A${r} ${r} 0 1 ${s} ${C} ${C + r}A${r} ${r} 0 1 ${s} ${C} ${C - r}`;
}

/** Tick segments: top, right, bottom, left. */
export const TICKS = [
  `M${C} ${C - ticks.outer}V${C - ticks.inner}`,
  `M${C + ticks.outer} ${C}H${C + ticks.inner}`,
  `M${C} ${C + ticks.outer}V${C + ticks.inner}`,
  `M${C - ticks.outer} ${C}H${C - ticks.inner}`,
] as const;

/**
 * The Trix Arena badge, rebuilt as vectors (see scripts/trace-logo.mjs).
 * Class names (b-*) are hooks for BadgeAnimated. Keep them stable.
 */
export function BadgeArt({ paint = "gradient", title, className, idPrefix, emblemOnly }: BadgeArtProps) {
  const gid = `${idPrefix}-g`;
  const cut = `${idPrefix}-cut`;
  const fill = paint === "gradient" ? `url(#${gid})` : paint;

  return (
    <svg
      viewBox="0 0 1000 1000"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        {paint === "gradient" && (
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="990" y2="0">
            {BRAND_GRADIENT.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        )}
        {/* Cuts a hairline gap into the lower rifle where the upper rifle crosses it. */}
        <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
          <rect width="1000" height="1000" fill="#fff" />
          <path
            className="b-rifle-right"
            d={RIFLE_RIGHT}
            fill="#000"
            fillRule="evenodd"
            stroke="#000"
            strokeWidth="10"
            strokeLinejoin="round"
          />
        </mask>
      </defs>

      <g fill="none" stroke={fill}>
        {!emblemOnly && (
          <path className="b-ring b-ring-outer" d={ringPath(outerRing.r, true)} strokeWidth={outerRing.stroke} />
        )}
        {/* ring B runs counter-clockwise, opposite to the others, for the draw-in */}
        <path className="b-ring b-ring-b" d={ringPath(ringB.r, false)} strokeWidth={ringB.stroke} />
        <path className="b-ring b-ring-a" d={ringPath(ringA.r, true)} strokeWidth={ringA.stroke} />
        {TICKS.map((d) => (
          <path key={d} className="b-tick" d={d} strokeWidth={ticks.stroke} />
        ))}
      </g>

      <g fill={fill}>
        <g mask={`url(#${cut})`}>
          <path className="b-rifle-left" d={RIFLE_LEFT} fillRule="evenodd" />
        </g>
        <path className="b-rifle-right" d={RIFLE_RIGHT} fillRule="evenodd" />
        {!emblemOnly && (
          <g className="b-text">
            {TEXT_TOP.map((d, i) => (
              <path key={`t${i}`} className="b-glyph" d={d} />
            ))}
            {TEXT_BOTTOM.map((d, i) => (
              <path key={`b${i}`} className="b-glyph" d={d} />
            ))}
          </g>
        )}
      </g>
    </svg>
  );
}

/** Static badge. Server-safe. */
export function Badge(props: Omit<BadgeArtProps, "idPrefix">) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return <BadgeArt idPrefix={`badge${id}`} {...props} />;
}

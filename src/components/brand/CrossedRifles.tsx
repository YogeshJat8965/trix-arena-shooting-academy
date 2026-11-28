import { useId } from "react";
import { BRAND_GRADIENT, RIFLE_LEFT, RIFLE_RIGHT, RIFLES_VIEWBOX } from "./logo-data";
import type { BadgePaint } from "./Badge";

type Props = { paint?: BadgePaint; className?: string; title?: string };

/** The badge's crossed rifles on their own (watermarks, separators, icons). */
export function CrossedRifles({ paint = "currentColor", className, title }: Props) {
  const id = `cr${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const fill = paint === "gradient" ? `url(#${id}-g)` : paint;
  const [x, y, w, h] = RIFLES_VIEWBOX;
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        {paint === "gradient" && (
          <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1={x} y1="0" x2={x + w} y2="0">
            {BRAND_GRADIENT.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        )}
        <mask id={`${id}-cut`} maskUnits="userSpaceOnUse" x={x - 20} y={y - 20} width={w + 40} height={h + 40}>
          <rect x={x - 20} y={y - 20} width={w + 40} height={h + 40} fill="#fff" />
          <path d={RIFLE_RIGHT} fill="#000" fillRule="evenodd" stroke="#000" strokeWidth="10" strokeLinejoin="round" />
        </mask>
      </defs>
      <g fill={fill}>
        <path d={RIFLE_LEFT} fillRule="evenodd" mask={`url(#${id}-cut)`} />
        <path d={RIFLE_RIGHT} fillRule="evenodd" />
      </g>
    </svg>
  );
}

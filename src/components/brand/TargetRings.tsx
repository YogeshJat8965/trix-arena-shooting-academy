type Props = {
  /**
   * "line": hairline rings in currentColor (background motif).
   * "print": a printed 10 m air-rifle card: black aiming mark over rings 4–10,
   *          numbers 1–8 on the four axes. Put it on a paper surface.
   */
  variant?: "line" | "print";
  numbers?: boolean;
  className?: string;
  /** Keep 1 px lines however large the SVG is drawn (line variant). */
  hairline?: boolean;
  title?: string;
};

// Ring k (1 = outermost) has radius 100 - (k - 1) * 10. Ring 10 = 10, inner ten = 2.5.
const RINGS = Array.from({ length: 10 }, (_, i) => 100 - i * 10);
const NUMBERED = [1, 2, 3, 4, 5, 6, 7, 8];
const numberRadius = (k: number) => 100 - (k - 1) * 10 - 5;
const BULL_FROM = 4; // aiming mark covers rings 4..10

export function TargetRings({ variant = "line", numbers = false, className, hairline = true, title }: Props) {
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };

  if (variant === "print") {
    const bullR = RINGS[BULL_FROM - 1];
    return (
      <svg viewBox="-104 -104 208 208" className={className} focusable="false" {...a11y}>
        <circle r={bullR} fill="#141414" />
        {RINGS.map((r, i) => (
          <circle
            key={r}
            r={r}
            fill="none"
            stroke={i + 1 >= BULL_FROM ? "#efe9dc" : "#141414"}
            strokeWidth={i === 0 ? 0.9 : 0.6}
            opacity={i + 1 >= BULL_FROM ? 0.85 : 1}
          />
        ))}
        <circle r={2.5} fill="#efe9dc" />
        {numbers &&
          NUMBERED.map((k) =>
            [0, 90, 180, 270].map((deg) => {
              const t = (deg * Math.PI) / 180;
              const rr = numberRadius(k);
              return (
                <text
                  key={`${k}-${deg}`}
                  x={Math.round(Math.cos(t) * rr * 100) / 100}
                  y={Math.round(Math.sin(t) * rr * 100) / 100}
                  fill={k >= BULL_FROM ? "#efe9dc" : "#141414"}
                  fontSize="5.4"
                  fontFamily="var(--font-mono), monospace"
                  fontWeight="600"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {k}
                </text>
              );
            }),
          )}
      </svg>
    );
  }

  return (
    <svg viewBox="-104 -104 208 208" className={className} focusable="false" {...a11y}>
      <g fill="none" stroke="currentColor" vectorEffect={hairline ? "non-scaling-stroke" : undefined}>
        {RINGS.map((r, i) => (
          <circle
            key={r}
            r={r}
            strokeWidth={i === 0 || i === BULL_FROM - 1 ? 1.4 : 0.8}
            vectorEffect={hairline ? "non-scaling-stroke" : undefined}
          />
        ))}
        <circle r={2.5} fill="currentColor" stroke="none" />
      </g>
      {numbers &&
        NUMBERED.map((k) =>
          [0, 90, 180, 270].map((deg) => {
            const t = (deg * Math.PI) / 180;
            const rr = numberRadius(k);
            return (
              <text
                key={`${k}-${deg}`}
                x={Math.round(Math.cos(t) * rr * 100) / 100}
                y={Math.round(Math.sin(t) * rr * 100) / 100}
                fill="currentColor"
                fontSize="4.6"
                fontFamily="var(--font-mono), monospace"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {k}
              </text>
            );
          }),
        )}
    </svg>
  );
}

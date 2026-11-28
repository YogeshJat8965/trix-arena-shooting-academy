type Props = {
  className?: string;
  /** Draw the scope's edge circle. */
  ring?: boolean;
  /** Mil-dots along both axes. */
  dots?: boolean;
  /** Keep hairlines 1 px at any size. */
  hairline?: boolean;
  title?: string;
};

const DOTS = [-50, -40, -30, -20, -10, 10, 20, 30, 40, 50];

/**
 * Duplex scope reticle: thick outer posts, fine centre cross with a gap, mil-dots.
 * Uses currentColor so it can be a faint watermark or a bright UI element.
 */
export function Reticle({ className, ring = true, dots = true, hairline = true, title }: Props) {
  const ve = hairline ? ("non-scaling-stroke" as const) : undefined;
  return (
    <svg
      viewBox="-102 -102 204 204"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g stroke="currentColor" fill="none" strokeLinecap="butt">
        {ring && <circle r="99" strokeWidth="1.2" vectorEffect={ve} />}
        {/* fine cross with a small centre gap */}
        <path d="M-96 0H-6M6 0H96M0 -96V-6M0 6V96" strokeWidth="0.8" vectorEffect={ve} />
      </g>
      {/* heavy posts */}
      <g fill="currentColor">
        <rect x="-99" y="-2.6" width="40" height="5.2" />
        <rect x="59" y="-2.6" width="40" height="5.2" />
        <rect x="-2.6" y="59" width="5.2" height="40" />
        <rect x="-2.6" y="-99" width="5.2" height="40" />
        {dots &&
          DOTS.map((d) => (
            <g key={d}>
              <circle cx={d} cy="0" r="1.5" />
              <circle cx="0" cy={d} r="1.5" />
            </g>
          ))}
        <circle r="1.1" />
      </g>
    </svg>
  );
}

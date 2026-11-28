type Props = { className?: string; flip?: boolean };

/**
 * A pellet's flight line: a shallow dashed arc ending in a small impact mark. Used to
 * stitch sections together (drawn on scroll from Phase 6).
 */
export function Trajectory({ className, flip }: Props) {
  return (
    <svg
      viewBox="0 0 600 120"
      className={className}
      aria-hidden
      focusable="false"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M4 100C180 18 400 8 584 46"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="2 9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <g
        transform="translate(584 46)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      >
        <circle r="7" />
        <path d="M-12 0H-9M9 0H12M0 -12V-9M0 9V12" />
      </g>
    </svg>
  );
}

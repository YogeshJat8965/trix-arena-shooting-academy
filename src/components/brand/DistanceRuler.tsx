type Props = {
  /** 0 = top of the page (10 m away), 1 = bottom (at the target). */
  progress?: number;
  className?: string;
};

const STEPS = Array.from({ length: 21 }, (_, i) => i); // 10.0 m … 0.0 m in 0.5 m steps

/**
 * Range distance ruler: the page is a 10 m lane and the marker is the shooter's
 * position. Scroll-linked in Phase 3; static here.
 */
export function DistanceRuler({ progress = 0, className = "" }: Props) {
  const p = Math.min(1, Math.max(0, progress));
  const metres = (10 - p * 10).toFixed(1);
  return (
    <div className={`relative h-full w-14 select-none ${className}`} aria-hidden>
      <div className="absolute inset-y-0 right-0 w-px bg-steel" />
      {STEPS.map((i) => {
        const major = i % 2 === 0;
        return (
          <div
            key={i}
            className="absolute right-0 flex -translate-y-1/2 items-center gap-1.5"
            style={{ top: `${i * 5}%` }}
          >
            {major && <span className="data text-[9px] text-mute">{10 - i / 2}M</span>}
            <span className={`h-px bg-steel ${major ? "w-3" : "w-1.5"}`} />
          </div>
        );
      })}
      {/* marker sits on the far side of the line so it never covers the tick labels */}
      <div className="absolute left-full flex -translate-y-1/2 items-center" style={{ top: `${p * 100}%` }}>
        <svg viewBox="0 0 10 10" className="-ml-px size-2.5 text-red">
          <path d="M10 0L0 5L10 10Z" fill="currentColor" />
        </svg>
        <span className="data ml-1 rounded-tag bg-red-cta px-1 py-0.5 text-[9px] text-white">{metres}</span>
      </div>
    </div>
  );
}

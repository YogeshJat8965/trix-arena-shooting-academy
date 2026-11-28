type Props = {
  lane: number;
  label: string;
  tone?: "ink" | "paper";
  className?: string;
  /** Render the label as the section's heading element (keeps outline semantic). */
  as?: "div" | "h2" | "p";
};

/**
 * Section label styled as range signage: a big outlined stencil lane number, a mono
 * label, and a ruler line running to the edge.
 */
export function LaneMarker({ lane, label, tone = "ink", className = "", as: Tag = "div" }: Props) {
  const num = String(lane).padStart(2, "0");
  const ink = tone === "ink";
  return (
    <Tag className={`flex items-end gap-4 sm:gap-6 ${className}`}>
      <span
        aria-hidden
        className={`font-stencil text-[clamp(3.5rem,7vw,6.5rem)] leading-[0.78] font-extrabold tracking-tight text-transparent ${
          ink ? "[-webkit-text-stroke:1.5px_var(--color-bone)]" : "[-webkit-text-stroke:1.5px_var(--color-paper-ink)]"
        }`}
      >
        {num}
      </span>
      <span className="flex flex-col gap-2 pb-1">
        <span className={`eyebrow ${ink ? "text-red" : "text-red-deep"}`}>Lane {num}</span>
        <span className={`eyebrow ${ink ? "text-bone" : "text-paper-ink"}`}>{label}</span>
      </span>
      <span
        aria-hidden
        className={`mb-1.5 h-2.5 flex-1 border-b ${ink ? "border-steel text-steel" : "border-paper-ink/30 text-paper-ink/30"}`}
        style={{
          backgroundImage: "repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 10px)",
          backgroundSize: "100% 100%",
        }}
      />
    </Tag>
  );
}

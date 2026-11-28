type Props = { className?: string; side?: "both" | "left" | "right" };

// Deterministic layout: [top %, height %, offset px]
const LEFT: [number, number, number][] = [
  [8, 26, 18],
  [42, 18, 34],
  [70, 22, 12],
];
const RIGHT: [number, number, number][] = [
  [14, 20, 14],
  [46, 28, 30],
  [80, 14, 20],
];

/**
 * Range lane lights at the section edges: thin glowing tubes, blue on the left and red
 * on the right (Player Blue vs Player Red). Decorative and very low key.
 */
export function LightStrips({ className = "", side = "both" }: Props) {
  const strip = (color: "blue" | "red", [top, h, off]: [number, number, number], edge: "left" | "right", i: number) => (
    <div key={`${edge}${i}`} className="absolute" style={{ top: `${top}%`, height: `${h}%`, [edge]: `${off}px` }}>
      <div className={`absolute inset-y-0 -left-3 w-7 opacity-25 blur-xl ${color === "blue" ? "bg-blue" : "bg-red"}`} />
      <div
        className={`relative h-full w-[2px] rounded-full bg-linear-to-b from-transparent to-transparent ${
          color === "blue" ? "via-blue" : "via-red"
        } opacity-80`}
      />
    </div>
  );
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {side !== "right" && LEFT.map((s, i) => strip("blue", s, "left", i))}
      {side !== "left" && RIGHT.map((s, i) => strip("red", s, "right", i))}
    </div>
  );
}

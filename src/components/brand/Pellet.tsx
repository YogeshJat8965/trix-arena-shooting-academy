import { r2, seeded } from "@/lib/random";

/**
 * Diabolo airgun pellet, side profile, nose pointing right. The shape is specific to
 * airguns (not a bullet), which keeps the brand honest. Used as separators and bullets.
 */
export function Pellet({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 30 14"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {/* flared hollow skirt (left) → narrow waist → round head (right) */}
      <path
        fill="currentColor"
        d="M1.2 0.6C6 1.6 11 3.6 14 4.6H15.6C16 2.2 17.6 1 20 1C26 1 30 3.6 30 7C30 10.4 26 13 20 13C17.6 13 16 11.8 15.6 9.4H14C11 10.4 6 12.4 1.2 13.4Q0 13.4 0 12.6V1.4Q0 0.6 1.2 0.6Z"
      />
      <path d="M14.8 4.6V9.4" stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
      <path
        d="M19 2.6C22.6 2.2 26.4 3.4 27.8 5.6"
        stroke="#fff"
        strokeOpacity="0.4"
        strokeWidth="0.8"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

type HoleProps = {
  /** Same seed = same hole, on server and client. */
  seed?: number;
  className?: string;
  /** Surface the hole is punched into. */
  surface?: "paper" | "ink";
};

function blob(rand: () => number, radius: number, jitter: number, points: number) {
  const pts: string[] = [];
  const phase = rand() * Math.PI * 2;
  for (let i = 0; i < points; i++) {
    const t = phase + (i / points) * Math.PI * 2;
    const r = radius * (1 + (rand() - 0.5) * 2 * jitter);
    pts.push(`${r2(Math.cos(t) * r)},${r2(Math.sin(t) * r)}`);
  }
  return pts.join(" ");
}

/** A pellet hole torn through target paper: bruised rim, ragged hole, hairline tears. */
export function PelletHole({ seed = 1, className, surface = "paper" }: HoleProps) {
  const rand = seeded(seed * 7919 + 13);
  const bruise = blob(rand, 30, 0.1, 26);
  const hole = blob(rand, 17, 0.14, 22);
  const lip = blob(rand, 20, 0.12, 22);
  const tears = Array.from({ length: 3 + Math.floor(rand() * 3) }, () => {
    const t = rand() * Math.PI * 2;
    const r0 = 17 + rand() * 2;
    const r1 = 23 + rand() * 9;
    return `M${r2(Math.cos(t) * r0)} ${r2(Math.sin(t) * r0)}L${r2(Math.cos(t + (rand() - 0.5) * 0.25) * r1)} ${r2(
      Math.sin(t + (rand() - 0.5) * 0.25) * r1,
    )}`;
  });
  const onPaper = surface === "paper";
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden focusable="false">
      <polygon points={bruise} fill={onPaper ? "#3b2e1f" : "#000"} opacity={onPaper ? 0.1 : 0.4} />
      <polygon points={lip} fill={onPaper ? "#d9cfbb" : "#2a2a30"} />
      <path
        d={tears.join("")}
        stroke={onPaper ? "#2a2219" : "#000"}
        strokeOpacity="0.45"
        strokeWidth="0.9"
        fill="none"
      />
      <polygon points={hole} fill="#0b0b0d" />
      <polygon points={hole} fill="none" stroke="#000" strokeOpacity="0.6" strokeWidth="2.4" />
    </svg>
  );
}

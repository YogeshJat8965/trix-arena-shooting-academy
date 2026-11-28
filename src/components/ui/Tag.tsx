import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** urgent = scarcity ("2 lanes left"), live = open/available, neutral = facts. */
  tone?: "urgent" | "live" | "neutral" | "paper";
  className?: string;
};

const TONES = {
  urgent: { box: "border-red/45 text-red", dot: "bg-red" },
  live: { box: "border-blue/40 text-blue", dot: "bg-blue" },
  neutral: { box: "border-steel text-mute", dot: "" },
  paper: { box: "border-paper-ink/30 text-paper-ink", dot: "" },
} as const;

/** Mono range label. Urgent and live tags get a pulsing status dot. */
export function Tag({ children, tone = "neutral", className = "" }: Props) {
  const t = TONES[tone];
  return (
    <span
      className={`eyebrow inline-flex shrink-0 items-center gap-2 border whitespace-nowrap px-2.5 py-1.5 ${t.box} ${className}`}
    >
      {t.dot && (
        <span className="relative flex size-1.5" aria-hidden>
          <span className={`absolute inline-flex size-full animate-ping rounded-full opacity-60 ${t.dot}`} />
          <span className={`relative inline-flex size-1.5 rounded-full ${t.dot}`} />
        </span>
      )}
      {children}
    </span>
  );
}

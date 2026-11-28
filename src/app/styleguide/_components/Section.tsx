import type { ReactNode } from "react";
import { LaneMarker } from "@/components/brand/LaneMarker";

export function Section({
  id,
  lane,
  label,
  intro,
  children,
}: {
  id: string;
  lane: number;
  label: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-steel/60 pt-14 pb-20">
      <LaneMarker lane={lane} label={label} as="h2" />
      {intro && <p className="mt-6 max-w-2xl text-mute">{intro}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

export function Card({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure className={`flex min-w-0 flex-col gap-4 ${className}`}>
      <div className="metal relative flex min-h-56 items-center justify-center overflow-hidden border border-ink-3 p-6">
        {children}
      </div>
      <figcaption className="flex flex-col gap-1">
        <span className="eyebrow text-bone">{title}</span>
        {note && <span className="text-sm text-mute">{note}</span>}
      </figcaption>
    </figure>
  );
}

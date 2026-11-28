"use client";

import { ArrowUpIcon } from "@/components/ui/icons";
import { LANES, laneNo } from "./nav";
import { scrollToTarget } from "./SmoothScroll";
import { useLaneLink } from "./useLaneLink";

export function FooterLanes() {
  const laneLink = useLaneLink();
  return (
    <ul className="flex flex-col gap-2.5">
      {LANES.map((l) => (
        <li key={l.id}>
          <a href={`/#${l.id}`} onClick={laneLink(l.id)} className="group inline-flex items-baseline gap-2.5 text-bone">
            <span className="data text-xs text-steel transition-colors group-hover:text-red">{laneNo(l.lane)}</span>
            <span className="transition-colors group-hover:text-red">{l.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => scrollToTarget(0, 0)}
      className="group eyebrow inline-flex items-center gap-2 text-mute transition-colors hover:text-bone"
    >
      Back to the firing line
      <ArrowUpIcon className="size-4 transition-transform duration-300 ease-snap group-hover:-translate-y-1" />
    </button>
  );
}

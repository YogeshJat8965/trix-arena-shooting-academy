import { LaneMarker } from "@/components/brand/LaneMarker";
import { TargetRings } from "@/components/brand/TargetRings";

/**
 * Top of an inner page: lane marker, big title, lead. The faint target rings echo the
 * home page without competing with the text.
 */
export function PageHeader({
  lane,
  label,
  title,
  accent,
  intro,
  meta,
}: {
  lane: number;
  label: string;
  title: string;
  /** Second half of the title, in the muted tone. */
  accent?: string;
  intro: string;
  meta?: React.ReactNode;
}) {
  return (
    <header className="relative">
      <TargetRings className="pointer-events-none absolute -top-[40%] -right-[35%] w-[80%] max-w-none text-bone/[0.045] lg:-right-[20%] lg:w-[60%]" />
      <div className="relative">
        <LaneMarker lane={lane} label={label} />
        <h1 className="font-display text-display mt-8 max-w-[16ch] font-extrabold uppercase">
          {title}
          {accent && <span className="text-mute"> {accent}</span>}
        </h1>
        <p className="text-lead mt-6 max-w-2xl text-mute">{intro}</p>
        {meta && <div className="mt-6">{meta}</div>}
      </div>
    </header>
  );
}

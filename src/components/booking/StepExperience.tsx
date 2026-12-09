import { CrosshairIcon } from "@/components/ui/icons";
import { formatINR, totalPellets, type Package } from "@/content/packages";
import { BOOKING } from "@/lib/booking/config";

/** Step 1: pick the experience. Radio cards. */
export function StepExperience({
  packages,
  value,
  onChange,
}: {
  packages: Package[];
  value?: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="sr-only">Choose an experience</legend>
      {packages.map((p) => {
        const on = value === p.id;
        return (
          <label
            key={p.id}
            className={`group/opt relative flex cursor-pointer items-center gap-4 border p-4 outline-offset-3 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-blue sm:p-5 ${
              on ? "border-red bg-ink-3" : "border-steel bg-ink-2 hover:border-bone/40"
            }`}
          >
            <input
              type="radio"
              name="package"
              value={p.id}
              checked={on}
              onChange={() => onChange(p.id)}
              className="sr-only"
            />
            <span
              className={`flex size-9 shrink-0 items-center justify-center border transition-colors ${
                on ? "border-red text-red" : "border-steel text-steel group-hover/opt:text-mute"
              }`}
              aria-hidden
            >
              <CrosshairIcon
                className={`size-5 transition-transform duration-500 ease-snap ${on ? "rotate-90" : ""}`}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block text-[0.65rem] text-mute">
                {p.format === "group"
                  ? `Group · ${BOOKING.group.minPeople}–${BOOKING.group.maxPeople}`
                  : p.format === "duo"
                    ? "Duo"
                    : "Solo"}{" "}
                · {totalPellets(p)} pellets{p.format === "group" ? " each" : ""}
              </span>
              <span className="font-display mt-1 block text-2xl leading-none font-extrabold uppercase">{p.name}</span>
              <span className="mt-1 block truncate text-sm text-mute">{p.hook}</span>
            </span>
            <span className="text-right">
              <span className="data block text-xl text-bone">{formatINR(p.price)}</span>
              <span className="data block text-[0.65rem] text-mute">{p.priceUnit}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

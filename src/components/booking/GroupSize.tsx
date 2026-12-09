import { formatINR } from "@/content/packages";
import { BOOKING } from "@/lib/booking/config";
import { batchesLabel, groupPlan } from "@/lib/booking/plan";

/**
 * The Group package: how many people (3–21 online), the total, and how they'll shoot (all
 * together, or in batches back to back when there are more people than lanes).
 */
export function GroupSize({
  people,
  pricePerPerson,
  onChange,
  onTooMany,
}: {
  people: number;
  pricePerPerson: number;
  onChange: (n: number) => void;
  /** + at the online limit, or "More than 21?": the call / WhatsApp popup. */
  onTooMany: () => void;
}) {
  const { minPeople, maxPeople } = BOOKING.group;
  const plan = groupPlan(people);
  const btn =
    "inline-flex size-12 items-center justify-center border border-steel text-2xl text-bone transition-colors hover:border-bone/50 disabled:opacity-30";
  return (
    <div className="flex flex-col gap-3 border border-steel bg-ink-2 p-4">
      <span className="eyebrow text-mute" id="group-size">
        How many people?
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={btn}
          onClick={() => onChange(people - 1)}
          disabled={people <= minPeople}
          aria-label="One person less"
        >
          −
        </button>
        <output aria-labelledby="group-size" aria-live="polite" className="data w-12 text-center text-3xl text-bone">
          {people}
        </output>
        <button
          type="button"
          className={btn}
          onClick={() => (people >= maxPeople ? onTooMany() : onChange(people + 1))}
          aria-label="One person more"
        >
          +
        </button>
        <span className="ml-auto text-right">
          <span className="data block text-xl text-bone">{formatINR(pricePerPerson * people)}</span>
          <span className="data block text-[0.65rem] text-mute">
            {people} × {formatINR(pricePerPerson)}
          </span>
        </span>
      </div>
      <p className="text-sm text-mute">
        {plan.hours === 1
          ? `${people} lanes, everyone together for about an hour.`
          : `More people than lanes, so ${batchesLabel(plan)}, back to back: ${plan.lanes} lanes for ${plan.hours} hours.`}
      </p>
      <button
        type="button"
        onClick={onTooMany}
        className="self-start text-xs text-mute underline underline-offset-4 hover:text-bone"
      >
        More than {maxPeople} people?
      </button>
    </div>
  );
}

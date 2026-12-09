import { Pellet } from "@/components/brand/Pellet";
import { Viewfinder } from "@/components/brand/Viewfinder";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Odometer } from "@/components/ui/Odometer";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import { GUNS } from "@/content/guns";
import { formatLabel, gunCount, totalPellets, type Package } from "@/content/packages";

function Portrait({ p, wide }: { p: Package; wide?: boolean }) {
  const sizes = wide ? "(min-width: 1024px) 1360px, 86vw" : "(min-width: 1024px) 640px, 86vw";
  if (typeof p.image === "string") {
    return (
      <>
        <Photo
          k={p.image as PhotoKey}
          sizes={sizes}
          className="transition-transform duration-700 ease-snap group-hover/card:scale-[1.04]"
        />
        {p.format === "duo" && (
          <div aria-hidden className="absolute inset-x-0 bottom-0 grid h-1 grid-cols-2">
            <span className="bg-blue" />
            <span className="bg-red" />
          </div>
        )}
      </>
    );
  }
  const halves = [
    [p.image.blue, "blue"],
    [p.image.red, "red"],
  ] as const;
  return (
    <div className="grid h-full grid-cols-2">
      {halves.map(([k, side]) => (
        <div key={side} className="relative overflow-hidden">
          <Photo
            k={k as PhotoKey}
            sizes="(min-width: 1024px) 320px, 43vw"
            className="transition-transform duration-700 ease-snap group-hover/card:scale-[1.05]"
          />
          <div
            aria-hidden
            className={`absolute inset-0 mix-blend-soft-light ${side === "blue" ? "bg-blue/40" : "bg-red/40"}`}
          />
          <div aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${side === "blue" ? "bg-blue" : "bg-red"}`} />
        </div>
      ))}
      <span
        aria-hidden
        className="font-display absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ink px-2 py-1 text-3xl leading-none font-black text-bone"
      >
        VS
      </span>
    </div>
  );
}

/**
 * One experience as a range ticket: photo stub on top, a perforated tear line, and a
 * brushed plate with the name, the price (rolls in), and the exact loadout (per person for
 * a group). `wide`: the odd one out, spanning both columns on desktop.
 */
export function PackageCard({ p, wide = false }: { p: Package; wide?: boolean }) {
  const duo = p.format === "duo";
  const group = p.format === "group";
  return (
    <Viewfinder className="h-full" offset={8}>
      <article className="group/card relative flex h-full flex-col overflow-hidden border border-ink-3 bg-ink-2">
        <div
          className={`relative aspect-[2/1] overflow-hidden bg-ink-3 sm:aspect-[16/10] ${wide ? "lg:aspect-[16/5]" : ""}`}
        >
          <Portrait p={p} wide={wide} />
          <div aria-hidden className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-ink/80 to-transparent" />
          <span className="eyebrow absolute top-4 left-4 inline-flex items-center gap-2 text-bone">
            <span className={`size-1.5 rounded-full ${duo || group ? "bg-blue" : "bg-red"}`} />
            {formatLabel(p)}
          </span>
        </div>

        {/* tear line with notches, like a ticket stub */}
        <div aria-hidden className="relative h-px">
          <span className="perforation absolute inset-x-6 top-0 h-px" />
          <span className="absolute -top-3 -left-3 size-6 rounded-full bg-ink" />
          <span className="absolute -top-3 -right-3 size-6 rounded-full bg-ink" />
        </div>

        <div className="metal flex flex-1 flex-col gap-4 p-5 sm:gap-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <span className={`eyebrow ${duo || group ? "text-blue" : "text-red"}`}>{p.hook}</span>
              <h3 className="font-display mt-1.5 text-[clamp(2rem,3.4vw,3rem)] leading-[0.9] font-extrabold uppercase sm:mt-2">
                {p.name}
              </h3>
            </div>
            <p className="flex items-baseline gap-2 text-bone">
              <Odometer value={p.price} className="text-3xl sm:text-[2.6rem]" />
              <span className="data text-xs text-mute">{p.priceUnit}</span>
            </p>
          </div>

          <p className="text-sm text-mute sm:text-base">{p.lines.join(" ")}</p>

          <div>
            <h4 className="eyebrow mb-2 text-mute sm:mb-3">{group ? "Loadout · each person" : "Loadout"}</h4>
            {/* phones: tighter rows, so the whole ticket fits on one screen */}
            <ul className="flex flex-col">
              {p.loadout.map((l) => (
                <li
                  key={l.guns.join("-")}
                  className="flex items-baseline gap-3 border-b border-steel/50 py-1 last:border-0 sm:py-2"
                >
                  <span className="data text-[0.8rem] text-bone sm:text-sm">
                    {l.guns.map((g) => GUNS[g].name).join(" or ")}
                  </span>
                  <span aria-hidden className="perforation h-px flex-1 self-center opacity-60" />
                  <span className="data inline-flex shrink-0 items-center gap-1.5 text-[0.8rem] text-bone sm:gap-2 sm:text-sm">
                    {l.pellets}
                    <Pellet className="h-2 w-auto text-red" title="pellets" />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-steel/60 pt-4 sm:gap-4 sm:pt-5">
            <span className="data text-xs text-mute">
              {gunCount(p)} guns · {totalPellets(p)} pellets{duo ? " shared" : group ? " each" : ""}
            </span>
            <ButtonLink href={`/book?package=${p.id}`}>{p.cta}</ButtonLink>
          </div>
        </div>
      </article>
    </Viewfinder>
  );
}

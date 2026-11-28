import { PelletHole } from "@/components/brand/Pellet";
import { TargetRings } from "@/components/brand/TargetRings";

export type Shooter = "solo" | "blue" | "red";
export type Hole = { id: number; x: number; y: number; seed: number; player: Shooter; score: number };

/** The rings sit in a box inset 9% inside the card. */
export const FACE_INSET = 0.09;
/** Ring-1 radius as a fraction of the ring box (TargetRings viewBox is 208 wide, ring 1 = 100). */
export const RING_UNIT = 100 / 208;
/** Target units → % of the ring box. */
export const toPct = (u: number) => 50 + u * RING_UNIT * 100;
/** Target units → % of the whole card. */
export const toCardPct = (u: number) => FACE_INSET * 100 + toPct(u) * (1 - FACE_INSET * 2);

/**
 * A printed practice card: cream stock, 10-ring face, little print marks in the corners,
 * and the pellet holes shot so far (duel holes get a Player Blue / Red ring).
 * Rendered twice by the game: the card itself and the magnified copy inside the scope.
 */
export function TargetFace({ holes }: { holes: Hole[] }) {
  return (
    <div className="paper absolute inset-0 overflow-hidden select-none">
      <div className="pointer-events-none absolute inset-x-[4.5%] top-[3%] flex justify-between font-mono text-[clamp(6px,0.9vw,9px)] tracking-[0.2em] text-paper-ink/60 uppercase">
        <span>Trix Arena · practice card</span>
        <span>Air rifle</span>
      </div>
      <div className="absolute inset-[9%]">
        <TargetRings variant="print" numbers className="absolute inset-0 h-full w-full" />
        {holes.map((h) => (
          <div
            key={h.id}
            className="absolute w-[9%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${toPct(h.x)}%`, top: `${toPct(h.y)}%` }}
          >
            <PelletHole seed={h.seed} className="hole-punch block w-full" />
            {h.player !== "solo" && (
              <span
                className={`absolute inset-[20%] rounded-full border-2 ${h.player === "blue" ? "border-blue" : "border-red"}`}
              />
            )}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-[4.5%] bottom-[3%] flex justify-between font-mono text-[clamp(6px,0.9vw,9px)] tracking-[0.2em] text-paper-ink/60 uppercase">
        <span>Lane 01</span>
        <span>Nº 0427</span>
      </div>
    </div>
  );
}

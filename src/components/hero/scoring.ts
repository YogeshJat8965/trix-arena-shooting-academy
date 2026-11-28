/**
 * Pure maths for the hero target. Target units: the outer scoring ring (ring 1) has
 * radius 1, rings are 0.1 apart, ring 10 has radius 0.1 (matches <TargetRings/>).
 */

export const SHOTS_PER_ROUND = 3;
export const MAX_ROUND = 32.7;

/**
 * ISSF-style decimal score: 10.9 dead centre, 10.0 at the edge of the ten ring,
 * x.0 at the outer edge of ring x, 0 (a miss) outside ring 1.
 */
export function decimalScore(d: number) {
  if (d > 1) return 0;
  const s = d <= 0.1 ? 10 + (0.1 - d) * 9 : 11 - d * 10;
  return Math.floor(s * 10 + 1e-9) / 10;
}

export const formatScore = (n: number) => n.toFixed(1);

/**
 * Hand sway: two incommensurate wobbles per axis plus a slow breathing drift.
 * Returns an offset in target units for amplitude `amp` at time `t` (seconds).
 */
export function sway(t: number, amp: number) {
  return {
    x: amp * (0.62 * Math.sin(1.31 * t) + 0.38 * Math.sin(2.87 * t + 1.3)),
    y: amp * (0.58 * Math.cos(1.73 * t + 0.4) + 0.42 * Math.sin(3.21 * t + 2.1)) + 0.016 * Math.sin(1.6 * t),
  };
}

/** Sway amplitude settles from unsteady to steady the longer the pointer is held still. */
export const AMP_UNSTEADY = 0.1;
export const AMP_STEADY = 0.022;
export function targetAmp(stillMs: number) {
  if (stillMs < 200) return AMP_UNSTEADY;
  if (stillMs > 900) return AMP_STEADY;
  return AMP_UNSTEADY + (AMP_STEADY - AMP_UNSTEADY) * ((stillMs - 200) / 700);
}

/** Roughly normal random offset (for taps and keyboard shots), in target units. */
export function jitter(sigma: number) {
  const u = 1 - Math.random();
  const v = Math.random();
  const r = Math.sqrt(-2 * Math.log(u)) * sigma;
  return { x: r * Math.cos(2 * Math.PI * v), y: r * Math.sin(2 * Math.PI * v) };
}

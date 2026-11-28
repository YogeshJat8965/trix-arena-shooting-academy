/**
 * Deterministic PRNG (mulberry32). Use this instead of Math.random() anywhere that
 * affects rendered output, so server and client render the same shapes (no hydration
 * mismatch) and Cache Components can prerender the page.
 */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round for compact, stable SVG attribute strings. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

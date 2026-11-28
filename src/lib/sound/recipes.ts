/**
 * Synthesised sound effects: pure DSP, no audio files, no licensing.
 * Each recipe returns mono samples at the given sample rate. The same code runs in the
 * browser (Web Audio buffers) and in Node (scripts/render-sounds.mjs writes WAV previews).
 * Keep this file import-free so Node can load it directly.
 */

export type SoundName = "shot" | "hit" | "click" | "tick" | "bell";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

type FilterType = "lowpass" | "highpass" | "bandpass";

/** RBJ biquad, applied in place. */
function biquad(buf: Float32Array, sr: number, type: FilterType, freq: number, q: number) {
  const w = (2 * Math.PI * freq) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number, b1: number, b2: number;
  if (type === "lowpass") {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
  } else if (type === "highpass") {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

/** Noise burst with an attack and exponential decay (seconds). */
function noise(sr: number, len: number, seed: number, attack: number, decay: number, start = 0) {
  const r = rng(seed);
  const out = new Float32Array(len);
  const s0 = Math.floor(start * sr);
  for (let i = s0; i < len; i++) {
    const t = (i - s0) / sr;
    const env = (t < attack ? t / attack : 1) * Math.exp(-Math.max(0, t - attack) / decay);
    out[i] = r() * env;
  }
  return out;
}

/** Sine with exponential pitch glide and decay. */
function tone(sr: number, len: number, f0: number, f1: number, glide: number, decay: number, start = 0) {
  const out = new Float32Array(len);
  const s0 = Math.floor(start * sr);
  let phase = 0;
  for (let i = s0; i < len; i++) {
    const t = (i - s0) / sr;
    const f = f1 + (f0 - f1) * Math.exp(-t / glide);
    phase += (2 * Math.PI * f) / sr;
    out[i] = Math.sin(phase) * Math.exp(-t / decay);
  }
  return out;
}

function mix(len: number, parts: [Float32Array, number][]) {
  const out = new Float32Array(len);
  for (const [buf, gain] of parts) for (let i = 0; i < len; i++) out[i] += buf[i] * gain;
  return out;
}

/** Gentle saturation, then normalise to the target peak. Short fade-out to avoid clicks. */
function finish(buf: Float32Array, sr: number, peak = 0.89, drive = 1.6) {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = Math.tanh(buf[i] * drive);
    max = Math.max(max, Math.abs(buf[i]));
  }
  const g = max ? peak / max : 1;
  const fade = Math.floor(0.01 * sr);
  for (let i = 0; i < buf.length; i++) {
    const f = i > buf.length - fade ? (buf.length - i) / fade : 1;
    buf[i] *= g * f;
  }
  return buf;
}

/** Airgun shot: sear click, a burst of compressed air, a soft body thump, faint spring ring. */
function shot(sr: number) {
  const len = Math.floor(0.36 * sr);
  const click = biquad(noise(sr, len, 11, 0.0002, 0.0009), sr, "highpass", 2500, 0.7);
  const airHi = biquad(noise(sr, len, 12, 0.0012, 0.032), sr, "bandpass", 1700, 0.8);
  const airLo = biquad(noise(sr, len, 13, 0.002, 0.05), sr, "bandpass", 620, 1.1);
  const thump = tone(sr, len, 180, 70, 0.02, 0.022);
  const ring = tone(sr, len, 930, 900, 0.2, 0.05, 0.004);
  return finish(
    mix(len, [
      [click, 1.1],
      [airHi, 0.95],
      [airLo, 0.55],
      [thump, 0.3],
      [ring, 0.05],
    ]),
    sr,
  );
}

/** Pellet through paper: a dry tick with a short papery resonance. */
function hit(sr: number) {
  const len = Math.floor(0.14 * sr);
  const tick = biquad(noise(sr, len, 21, 0.0003, 0.005), sr, "highpass", 1300, 0.7);
  const paper = biquad(noise(sr, len, 22, 0.0005, 0.014), sr, "bandpass", 2500, 5);
  const knock = tone(sr, len, 240, 160, 0.008, 0.008);
  return finish(
    mix(len, [
      [tick, 1],
      [paper, 0.45],
      [knock, 0.14],
    ]),
    sr,
    0.7,
  );
}

/** UI click: a two-stage "safety off" snick. Quiet. */
function click(sr: number) {
  const len = Math.floor(0.07 * sr);
  const a = biquad(noise(sr, len, 31, 0.0002, 0.0012), sr, "highpass", 3200, 0.7);
  const b = biquad(noise(sr, len, 32, 0.0002, 0.0016, 0.018), sr, "highpass", 2400, 0.7);
  const body = tone(sr, len, 2300, 2100, 0.02, 0.004, 0.018);
  return finish(
    mix(len, [
      [a, 0.7],
      [b, 1],
      [body, 0.18],
    ]),
    sr,
    0.45,
    1.2,
  );
}

/** UI hover: one detent of a scope turret. Tiny, dry, quieter than the click. */
function tick(sr: number) {
  const len = Math.floor(0.04 * sr);
  const snap = biquad(noise(sr, len, 51, 0.0001, 0.0012), sr, "bandpass", 3400, 2);
  const detent = tone(sr, len, 1500, 1300, 0.01, 0.005);
  return finish(
    mix(len, [
      [snap, 1],
      [detent, 0.3],
    ]),
    sr,
    0.42,
    1.2,
  );
}

/** Range bell: a small bright bell (booking confirmed). */
function bell(sr: number) {
  const len = Math.floor(1.6 * sr);
  const f = 1046.5; // C6
  const partials: [number, number, number][] = [
    [1, 1, 1.1],
    [2.0, 0.42, 0.55],
    [2.76, 0.26, 0.38],
    [4.07, 0.1, 0.2],
    [5.4, 0.06, 0.12],
  ];
  const strike = biquad(noise(sr, len, 41, 0.0005, 0.004), sr, "highpass", 4000, 0.7);
  const parts: [Float32Array, number][] = partials.map(([ratio, amp, decay]) => [
    tone(sr, len, f * ratio, f * ratio, 1, decay),
    amp,
  ]);
  parts.push([strike, 0.25]);
  return finish(mix(len, parts), sr, 0.6, 1);
}

export const RECIPES: Record<SoundName, (sampleRate: number) => Float32Array> = { shot, hit, click, tick, bell };

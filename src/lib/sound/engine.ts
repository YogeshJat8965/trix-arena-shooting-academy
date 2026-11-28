import { RECIPES, type SoundName } from "./recipes";

/**
 * Minimal Web Audio player for the synthesised effects. Buffers are rendered once per
 * sound on first use.
 *
 * Browser rule: a page may only make sound after the visitor has clicked, tapped or
 * pressed a key on it (hover and scroll don't count). So:
 *  - the AudioContext is only ever created inside such a gesture (`unlock`),
 *  - every later gesture re-checks it, so a context the browser or OS suspended
 *    (tab in background, headphones unplugged, laptop asleep) comes straight back,
 *  - a closed context is replaced.
 * State lives on globalThis so dev hot-reloads don't strand a dead context.
 */
type AudioState = { ctx: AudioContext | null; cache: Map<SoundName, AudioBuffer> };
const g = globalThis as typeof globalThis & { __trixAudio?: AudioState };
const S: AudioState = (g.__trixAudio ??= { ctx: null, cache: new Map() });

function create() {
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  S.ctx = new Ctor({ latencyHint: "interactive" });
  S.cache.clear(); // buffers belong to a context
  return S.ctx;
}

/** Call from inside a user gesture (pointerdown / click / keydown / touchend). */
export function unlock() {
  if (typeof window === "undefined") return;
  let c = S.ctx;
  if (!c || c.state === "closed") c = create();
  if (!c) return;
  if (c.state !== "running") void c.resume().catch(() => undefined);
  // iOS only unlocks once a sound has actually started inside the gesture
  const src = c.createBufferSource();
  src.buffer = c.createBuffer(1, 1, c.sampleRate);
  src.connect(c.destination);
  src.start();
}

/** Try to wake a suspended context (e.g. when the tab comes back). */
export function wake() {
  if (S.ctx && S.ctx.state !== "running" && S.ctx.state !== "closed") void S.ctx.resume().catch(() => undefined);
}

/**
 * @param jitter random pitch spread (0.04 = ±4%), so repeated sounds don't feel looped
 */
export function play(
  name: SoundName,
  { gain = 0.6, rate = 1, jitter = 0 }: { gain?: number; rate?: number; jitter?: number } = {},
) {
  const c = S.ctx;
  if (!c || c.state === "closed") return; // no gesture yet: stay silent, don't queue
  if (c.state !== "running") void c.resume().catch(() => undefined); // plays as soon as it resumes
  let buf = S.cache.get(name);
  if (!buf) {
    const data = RECIPES[name](c.sampleRate);
    buf = c.createBuffer(1, data.length, c.sampleRate);
    buf.getChannelData(0).set(data);
    S.cache.set(name, buf);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  const vol = c.createGain();
  vol.gain.value = gain;
  src.connect(vol).connect(c.destination);
  src.start();
}

export type { SoundName };

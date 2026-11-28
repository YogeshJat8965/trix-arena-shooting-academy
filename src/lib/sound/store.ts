import { play, type SoundName } from "./engine";

/**
 * Global "ear protection" switch. Sound is ON by default; turning it off is remembered
 * per browser.
 * A tiny external store (useSyncExternalStore-friendly) so any component can read it
 * without a provider.
 */
const KEY = "trix:sound";
let enabled = true;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    enabled = window.localStorage.getItem(KEY) !== "off";
  } catch {
    enabled = true;
  }
}

export const soundStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get() {
    load();
    return enabled;
  },
  getServer() {
    return true;
  },
  set(on: boolean) {
    load();
    enabled = on;
    try {
      window.localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      /* private mode: just don't persist */
    }
    listeners.forEach((fn) => fn());
  },
};

/** Play an effect only when sound is switched on. */
export function sfx(name: SoundName, opts?: Parameters<typeof play>[1]) {
  if (soundStore.get()) play(name, opts);
}

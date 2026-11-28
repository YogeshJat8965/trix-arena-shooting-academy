"use client";

import { useSyncExternalStore } from "react";

const clock = {
  subscribe(fn: () => void) {
    const id = window.setInterval(fn, 30_000);
    return () => window.clearInterval(id);
  },
  get: () => Math.floor(Date.now() / 60_000),
  server: () => null,
};

/**
 * The current time at minute resolution, or null during server rendering (so static
 * HTML never bakes in a clock and Cache Components can prerender).
 */
export function useMinute() {
  const m = useSyncExternalStore(clock.subscribe, clock.get, clock.server);
  return m === null ? null : new Date(m * 60_000);
}

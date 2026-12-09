"use client";

import { useEffect, useRef } from "react";

/** Why a refresh ran: the timer, or the person came back to the tab / window. */
export type RefreshReason = "tick" | "back";

/**
 * Keep what's on screen fresh while someone is looking at it: run `refresh` every
 * `everyMs` while the tab is visible, and straight away when they come back to it (another
 * tab, another app, an unlocked phone). A hidden tab doesn't ask the server anything, so
 * the database can go to sleep. The first load is the caller's (this only refreshes).
 */
export function useLiveRefresh(refresh: (why: RefreshReason) => void, everyMs: number, enabled = true) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const visible = () => document.visibilityState === "visible";
    const run = (why: RefreshReason) => {
      last = Date.now();
      latest.current(why);
    };
    const id = window.setInterval(() => {
      if (visible()) run("tick");
    }, everyMs);
    // focus and visibilitychange often fire together: one refresh is enough
    const back = () => {
      if (visible() && Date.now() - last > 2_000) run("back");
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [everyMs, enabled]);
}

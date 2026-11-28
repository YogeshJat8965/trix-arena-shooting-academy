"use client";

import { useEffect } from "react";
import { unlock, wake } from "@/lib/sound/engine";
import { sfx } from "@/lib/sound/store";

/**
 * Interface sounds for everything you can press, site-wide:
 *   hover (mouse only)  → a soft scope-turret "tick"; Book buttons (data-sfx="click")
 *                         get the louder safety-off "click"
 *   click / tap / Enter → "click"
 * Elements with their own sound (the practice target, the sound switch) opt out with
 * data-sfx="none". Uses `click`, not pointerdown, so starting a scroll on a card or
 * link stays silent on phones.
 *
 * Browsers allow sound only after the first click/tap/key on the page, so that first
 * gesture also unlocks audio; before it, hovering is silent (no site can change that).
 */
const PRESSABLE = [
  "a[href]",
  "button",
  "summary",
  "select",
  "label",
  'input[type="checkbox"]',
  'input[type="radio"]',
  '[role="button"]',
  '[role="radio"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  "[data-sfx]",
].join(",");

function pressable(target: EventTarget | null) {
  const el = target instanceof Element ? target.closest(PRESSABLE) : null;
  if (!el || el.closest('[data-sfx="none"]')) return null;
  if (el.matches(":disabled, [aria-disabled='true']")) return null;
  return el;
}

export function ShellSfx() {
  useEffect(() => {
    // every gesture (re)unlocks audio: cheap, and recovers a context the browser paused
    const GESTURES = ["pointerdown", "keydown", "touchend", "click"] as const;
    const gesture = () => unlock();
    for (const t of GESTURES) document.addEventListener(t, gesture, true);
    const onVisible = () => document.visibilityState === "visible" && wake();
    document.addEventListener("visibilitychange", onVisible);

    let last: Element | null = null;
    let lastHover = 0;
    let lastPress = 0;

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = pressable(e.target);
      if (el && el !== last && e.timeStamp - lastHover > 70) {
        lastHover = e.timeStamp;
        if (el.closest('[data-sfx="click"]')) sfx("click", { gain: 0.6 });
        else sfx("tick", { gain: 1, jitter: 0.06 });
      }
      last = el;
    };

    const onClick = (e: MouseEvent) => {
      const el = pressable(e.target);
      if (!el || e.timeStamp - lastPress < 60) return;
      // a <label> click is re-dispatched to its input: count it once
      if (el instanceof HTMLInputElement && el.closest("label")) return;
      lastPress = e.timeStamp;
      sfx("click", { gain: 0.85, jitter: 0.04 });
    };

    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("click", onClick, true);
    return () => {
      for (const t of GESTURES) document.removeEventListener(t, gesture, true);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}

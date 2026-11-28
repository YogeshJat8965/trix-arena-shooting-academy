"use client";

import { useSyncExternalStore } from "react";
import { EarmuffsIcon, EarmuffsOffIcon } from "@/components/ui/icons";
import { play } from "@/lib/sound/engine";
import { soundStore } from "@/lib/sound/store";

/** "Ear protection" switch for sound effects. On by default; "off" is remembered per browser. */
export function SoundToggle({ className = "", withLabel = false }: { className?: string; withLabel?: boolean }) {
  const on = useSyncExternalStore(soundStore.subscribe, soundStore.get, soundStore.getServer);
  const toggle = () => {
    const next = !on;
    soundStore.set(next);
    if (next) play("click", { gain: 0.5 });
  };
  return (
    <button
      type="button"
      onClick={toggle}
      data-sfx="none"
      aria-pressed={on}
      aria-label={on ? "Sound effects on. Turn off" : "Sound effects off. Turn on"}
      title={on ? "Sound on" : "Sound off"}
      className={`group relative inline-flex h-11 items-center justify-center gap-2.5 border transition-colors duration-200 ${
        withLabel ? "px-3.5" : "w-11"
      } ${on ? "border-bone/50 text-bone" : "border-steel text-mute hover:border-bone/40 hover:text-bone"} ${className}`}
    >
      {on ? <EarmuffsIcon className="size-5" /> : <EarmuffsOffIcon className="size-5" />}
      {withLabel && <span className="eyebrow">{on ? "Sound on" : "Sound off"}</span>}
      {on && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-blue" aria-hidden />}
    </button>
  );
}

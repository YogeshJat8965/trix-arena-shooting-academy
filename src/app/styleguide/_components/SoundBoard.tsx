"use client";

import { useState } from "react";
import { play, type SoundName } from "@/lib/sound/engine";
import { EarmuffsIcon } from "@/components/ui/icons";

const SOUNDS: { name: SoundName; label: string; use: string }[] = [
  { name: "shot", label: "Shot", use: "Hero target: every shot (pitch varies slightly)" },
  { name: "hit", label: "Paper hit", use: "Pellet lands on the target, ~80 ms after the shot" },
  { name: "click", label: "Click", use: "Every tap / click; hover on Book buttons" },
  { name: "tick", label: "Turret tick", use: "Hover on links and buttons (desktop, very quiet)" },
  { name: "bell", label: "Range bell", use: "Booking confirmed" },
];

/** Audition the synthesised effects (styleguide only). */
export function SoundBoard() {
  const [last, setLast] = useState<SoundName | null>(null);
  const trigger = (name: SoundName) => {
    setLast(name);
    if (name === "shot") {
      play("shot", { jitter: 0.04 });
      setTimeout(() => play("hit", { gain: 0.5 }), 80);
    } else play(name);
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {SOUNDS.map((s) => (
        <button
          key={s.name}
          type="button"
          onClick={() => trigger(s.name)}
          className={`metal flex flex-col items-start gap-3 border p-5 text-left transition-colors hover:border-bone/60 ${
            last === s.name ? "border-red" : "border-ink-3"
          }`}
        >
          <span className="flex items-center gap-3">
            <EarmuffsIcon className="size-6 text-bone" />
            <span className="font-display text-2xl font-bold uppercase">{s.label}</span>
          </span>
          <span className="text-sm text-mute">{s.use}</span>
          <span className="eyebrow text-red">▶ Play</span>
        </button>
      ))}
    </div>
  );
}

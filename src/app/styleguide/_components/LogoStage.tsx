"use client";

import { useState } from "react";
import { BadgeAnimated } from "@/components/brand/BadgeAnimated";

/** Animated badge with a replay control (styleguide only). */
export function LogoStage() {
  const [key, setKey] = useState(0);
  return (
    <div className="flex flex-col items-center gap-6">
      <BadgeAnimated
        replayKey={key}
        title="Trix Arena Shooting Academy"
        className="aspect-square w-[min(78vw,440px)]"
      />
      <button
        type="button"
        onClick={() => setKey((k) => k + 1)}
        className="eyebrow border border-steel px-4 py-2.5 text-mute transition-colors hover:border-bone hover:text-bone"
      >
        ↻ Replay intro
      </button>
    </div>
  );
}

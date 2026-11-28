"use client";

import { useSyncExternalStore } from "react";
import { Tag } from "@/components/ui/Tag";
import { rangeStatus } from "@/lib/hours";
import { SITE } from "@/content/site";

// A minute-resolution clock as an external store: same value all minute (stable snapshot),
// null on the server so the static HTML never bakes in a time.
const clock = {
  subscribe(fn: () => void) {
    const id = window.setInterval(fn, 30_000);
    return () => window.clearInterval(id);
  },
  get: () => Math.floor(Date.now() / 60_000),
  server: () => null,
};

/** Live "Open now · till 9 PM" tag, computed on the range's (IST) clock. */
export function OpenStatus({ className = "" }: { className?: string }) {
  const minute = useSyncExternalStore(clock.subscribe, clock.get, clock.server);
  if (minute === null) {
    return (
      <Tag className={className} tone="neutral">
        {SITE.hours.label}
      </Tag>
    );
  }
  const s = rangeStatus(new Date(minute * 60_000));
  return (
    <Tag className={className} tone={s.tone}>
      {s.label}
    </Tag>
  );
}

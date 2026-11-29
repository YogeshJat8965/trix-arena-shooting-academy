"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { scrollToTarget } from "./SmoothScroll";

/**
 * Lane links point at "/#id" so they work from any page. On the home page they
 * smooth-scroll instead of jumping. `close` (the phone menu) gets the scroll to run
 * once it has fully closed: scrolling is paused while it's open.
 */
export function useLaneLink() {
  const pathname = usePathname();
  return (id: string, close?: (then: () => void) => void) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== "/") {
      close?.(() => {}); // let Next navigate to /#id
      return;
    }
    e.preventDefault();
    const go = () => scrollToTarget(id === "top" ? 0 : `#${id}`);
    if (close) close(go);
    else go();
  };
}

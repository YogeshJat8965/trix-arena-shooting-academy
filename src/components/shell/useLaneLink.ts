"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { scrollToTarget } from "./SmoothScroll";

/**
 * Lane links point at "/#id" so they work from any page. On the home page they
 * smooth-scroll instead of jumping.
 */
export function useLaneLink() {
  const pathname = usePathname();
  return (id: string, after?: () => void) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== "/") return; // let Next navigate to /#id
    e.preventDefault();
    after?.();
    scrollToTarget(id === "top" ? 0 : `#${id}`);
  };
}

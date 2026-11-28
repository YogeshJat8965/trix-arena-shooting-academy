"use client";

import { useEffect, useState } from "react";

/**
 * True once the hero (#top) has scrolled away and neither the final booking section
 * (#visit) nor the footer is on screen: when floating CTAs help rather than cover things.
 */
export function useAfterHero() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("top");
    const visit = document.getElementById("visit");
    const footer = document.querySelector("footer");
    let heroIn = true;
    let visitIn = false;
    let footerIn = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === hero) heroIn = e.isIntersecting;
          if (e.target === visit) visitIn = e.isIntersecting;
          if (e.target === footer) footerIn = e.isIntersecting;
        }
        setShow(!heroIn && !visitIn && !footerIn);
      },
      { rootMargin: "0px 0px -25% 0px" },
    );
    if (hero) io.observe(hero);
    if (visit) io.observe(visit);
    if (footer) io.observe(footer);
    return () => io.disconnect();
  }, []);
  return show;
}

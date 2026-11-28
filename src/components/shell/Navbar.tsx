"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Lockup } from "@/components/brand/Wordmark";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { MenuIcon } from "@/components/ui/icons";
import { DESKTOP_LANES, LANES, type LaneId } from "./nav";
import { MobileMenu } from "./MobileMenu";
import { SoundToggle } from "./SoundToggle";
import { scrollToTarget } from "./SmoothScroll";
import { useLaneLink } from "./useLaneLink";

/**
 * Fixed top bar. Transparent over the hero, plated (blurred ink) once you scroll; slides
 * away while scrolling down and returns on the way up. Lane links show which section
 * you're in with a small crosshair.
 */
export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [active, setActive] = useState<LaneId | null>(null);
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const laneLink = useLaneLink();
  const closeMenu = useCallback(() => setMenu(false), []);

  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        setScrolled(y > 24);
        if (Math.abs(y - last) > 8) {
          setHidden(y > last && y > 260);
          last = y;
        }
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;
    const sections = LANES.map((l) => document.getElementById(l.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id as LaneId);
      },
      { rootMargin: "-42% 0px -55% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    const top = document.getElementById("top");
    const ioTop = new IntersectionObserver(([e]) => e.isIntersecting && setActive(null), {
      rootMargin: "-42% 0px -55% 0px",
    });
    if (top) ioTop.observe(top);
    return () => {
      io.disconnect();
      ioTop.disconnect();
    };
  }, [pathname]);

  const plated = scrolled || menu;
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 border-b transition-[translate,background-color,border-color,backdrop-filter] duration-500 ease-snap ${
          hidden && !menu ? "-translate-y-full" : "translate-y-0"
        } ${plated ? "border-steel/50 bg-ink/80 backdrop-blur-md" : "border-transparent bg-transparent"}`}
      >
        <div className="relative mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-5 sm:px-8 lg:px-10">
          <Link
            href="/"
            aria-label="Trix Arena, back to top"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                scrollToTarget(0, 0);
              }
            }}
            className="shrink-0"
          >
            <Lockup variant="compact" className="text-[1.55rem] sm:text-[1.7rem]" />
          </Link>

          <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center xl:flex">
            {DESKTOP_LANES.map((l) => {
              const on = active === l.id;
              return (
                <a
                  key={l.id}
                  href={`/#${l.id}`}
                  onClick={laneLink(l.id)}
                  aria-current={on ? "location" : undefined}
                  className={`group relative px-2.5 py-3 whitespace-nowrap 2xl:px-3.5 ${on ? "text-white" : "text-bone/90 hover:text-white"}`}
                >
                  <span className="eyebrow">{l.label}</span>
                  <span
                    aria-hidden
                    className={`absolute -bottom-0.5 left-1/2 flex -translate-x-1/2 items-center gap-1 transition-[opacity,scale] duration-300 ease-snap ${
                      on ? "scale-100 opacity-100" : "scale-50 opacity-0"
                    }`}
                  >
                    <span className="h-px w-2 bg-red" />
                    <span className="size-1.5 rounded-full border border-red" />
                    <span className="h-px w-2 bg-red" />
                  </span>
                </a>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <SoundToggle />
            {/* wrapper owns visibility: the button's own inline-flex would override "hidden" */}
            <span className="hidden sm:block">
              <ButtonLink href="/book" size="md">
                Book a lane
              </ButtonLink>
            </span>
            <button
              ref={menuBtn}
              type="button"
              onClick={() => setMenu(true)}
              aria-expanded={menu}
              aria-controls="mobile-menu"
              aria-label="Open menu"
              className="inline-flex size-11 items-center justify-center border border-steel text-bone xl:hidden"
            >
              <MenuIcon className="size-5" />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={menu} onClose={closeMenu} returnFocus={menuBtn} />
    </>
  );
}

"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { READY_EVENT, isReady } from "@/components/shell/Preloader";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Hero choreography.
 *  1. Entrance (after the intro): copy lines rise out of masks, the target card drops
 *     onto its wire with a little swing, the rest fades up.
 *  2. Desktop scroll: the hero pins and the view zooms into the target. The card slides
 *     to centre and scales ~5×, the copy falls away, a scope vignette closes in, and the
 *     black bull fills the screen just as the next (dark) section arrives.
 *  3. Phones/tablets: the same zoom, but the target sits under the copy there, so the hero
 *     scrolls normally until the card is centred (room to shoot), then a small flick
 *     down snaps through the whole zoom to the next section (a flick up snaps back).
 *     The hold uses CSS position: sticky, which the browser keeps perfectly still on
 *     touch scrolling (a JS pin can twitch at the start on phones).
 * Reduced motion: everything static, no pin.
 */
export function HeroMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const q = gsap.utils.selector(el);

      const enter = () => {
        document.documentElement.classList.add("hero-shown");
        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        // the backdrop is already showing behind the intro: just let it settle back
        tl.fromTo(q('[data-hero="bg"]'), { scale: 1.06 }, { scale: 1, duration: 1.8 }, 0)
          .fromTo(
            q("[data-hero-line]"),
            { opacity: 1, yPercent: 105 },
            { yPercent: 0, duration: 0.9, stagger: 0.09 },
            0.1,
          )
          .fromTo(q("[data-hero-in]"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06 }, 0.35)
          .fromTo(
            q('[data-hero="card"]'),
            { opacity: 0, y: -110, rotation: -5 },
            { opacity: 1, y: 0, rotation: 0, duration: 1.6, ease: "elastic.out(1, 0.5)" },
            0.3,
          );
      };
      if (isReady()) enter();
      else window.addEventListener(READY_EVENT, enter, { once: true });

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        const cardEl = q('[data-hero="card"]')[0] as HTMLElement | undefined;
        if (!cardEl) return;
        const centre = () => {
          const r = cardEl.getBoundingClientRect();
          return {
            x: window.innerWidth / 2 - (r.left + r.width / 2),
            y: window.innerHeight / 2 - (r.top + r.height / 2),
          };
        };
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "+=80%",
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        // Explicit from-values + immediateRender:false: the scrub must never capture the
        // entrance's mid-animation state (which would leave the copy hidden on scroll-back).
        const from = { immediateRender: false };
        tl.fromTo(
          q('[data-hero="copy"]'),
          { x: 0, opacity: 1 },
          { ...from, x: -90, opacity: 0, ease: "power1.in", duration: 0.45 },
          0,
        )
          .fromTo(
            q('[data-hero="stage-ui"], [data-hero="facts"]'),
            { opacity: 1 },
            { ...from, opacity: 0, duration: 0.25 },
            0,
          )
          .fromTo(
            cardEl,
            { x: 0, y: 0, scale: 1 },
            { ...from, x: () => centre().x, y: () => centre().y, scale: 5.2, ease: "power2.in", duration: 1 },
            0,
          )
          .fromTo(
            q('[data-hero="bg"]'),
            { scale: 1, opacity: 1 },
            { ...from, scale: 1.2, opacity: 0.3, duration: 1 },
            0,
          )
          .fromTo(
            q('[data-hero="vignette"]'),
            { opacity: 0 },
            { ...from, opacity: 1, ease: "power2.in", duration: 1 },
            0,
          );
        document.fonts?.ready.then(() => ScrollTrigger.refresh());
      });
      mm.add("(max-width: 1023px)", () => {
        const inner = q('[data-hero="pin"]')[0] as HTMLElement | undefined;
        const cardEl = q('[data-hero="card"]')[0] as HTMLElement | undefined;
        if (!inner || !cardEl) return;
        const spacer = document.createElement("div");
        spacer.setAttribute("aria-hidden", "true");
        el.appendChild(spacer);
        // layout position of the card inside the hero (offsets ignore transforms)
        const offsetIn = (node: HTMLElement) => {
          let y = 0;
          let n: HTMLElement | null = node;
          while (n && n !== inner) {
            y += n.offsetTop;
            n = n.offsetParent as HTMLElement | null;
          }
          return y;
        };
        const m = { stick: 0, dy: 0, run: 0, carry: 0, scale: 4 };
        const measure = () => {
          const vh = window.innerHeight;
          const centre = offsetIn(cardEl) + cardEl.offsetHeight / 2;
          m.stick = Math.min(0, Math.round(vh / 2 - centre)); // sticks with the card centred
          m.dy = Math.max(0, vh / 2 - centre); // short screens: card already above centre
          m.run = Math.round(vh * 0.7);
          // after the zoom: scroll on until the next section (the marquee) reaches the top.
          // When the sticky hero lets go, that section sits at stick + hero height.
          m.carry = Math.max(0, Math.round(m.stick + inner.offsetHeight));
          // black bull (radius ≈ 0.276 × card) grows to cover the screen's half-diagonal
          const cover = Math.hypot(window.innerWidth, vh) / 2 / (0.276 * cardEl.offsetWidth);
          m.scale = Math.min(7, Math.max(3, cover * 0.95));
          inner.style.position = "sticky";
          inner.style.top = `${m.stick}px`;
          spacer.style.height = `${m.run}px`;
        };
        measure();
        ScrollTrigger.addEventListener("refreshInit", measure);

        const from = { immediateRender: false };
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: inner,
            start: () => `top ${m.stick}px`,
            end: () => `+=${m.run}`,
            scrub: 0.5,
            invalidateOnRefresh: true,
          },
        });
        // A small flick is enough: once the zoom starts it runs on by itself until the
        // next section's marquee is at the top of the screen (and a flick back up returns
        // to the target), so nobody has to scroll a whole screen.
        const snapper = ScrollTrigger.create({
          trigger: inner,
          start: () => `top ${m.stick}px`,
          end: () => `+=${m.run + m.carry}`,
          invalidateOnRefresh: true,
          snap: {
            snapTo: [0, 1],
            directional: true,
            delay: 0.02,
            duration: { min: 0.5, max: 1.2 },
            ease: "power2.inOut",
            inertia: false,
          },
        });
        tl.to({}, { duration: 0.05 }) // the target sits centred, ready to shoot
          .fromTo(
            q('[data-hero="copy"]'),
            { y: 0, opacity: 1 },
            { ...from, y: -70, opacity: 0, ease: "power1.in", duration: 0.4 },
            0.05,
          )
          .fromTo(
            q('[data-hero="stage-ui"], [data-hero="facts"]'),
            { opacity: 1 },
            { ...from, opacity: 0, duration: 0.25 },
            0.05,
          )
          .fromTo(
            cardEl,
            { y: 0, scale: 1 },
            { ...from, y: () => m.dy, scale: () => m.scale, ease: "power2.in", duration: 1 },
            0.05,
          )
          .fromTo(
            q('[data-hero="bg"]'),
            { scale: 1, opacity: 1 },
            { ...from, scale: 1.2, opacity: 0.3, duration: 1 },
            0.05,
          )
          .fromTo(
            q('[data-hero="vignette"]'),
            { opacity: 0 },
            { ...from, opacity: 1, ease: "power2.in", duration: 1 },
            0.05,
          );
        requestAnimationFrame(() => ScrollTrigger.refresh());
        return () => {
          ScrollTrigger.removeEventListener("refreshInit", measure);
          snapper.kill();
          spacer.remove();
          inner.style.position = "";
          inner.style.top = "";
        };
      });

      return () => {
        window.removeEventListener(READY_EVENT, enter);
        mm.revert();
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative">
      {children}
    </div>
  );
}

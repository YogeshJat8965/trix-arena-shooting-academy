"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { Pellet } from "@/components/brand/Pellet";
import { Reticle } from "@/components/brand/Reticle";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { WhatsAppIcon } from "@/components/ui/icons";
import { HERO } from "@/content/copy";
import { sfx } from "@/lib/sound/store";
import {
  AMP_STEADY,
  AMP_UNSTEADY,
  MAX_ROUND,
  SHOTS_PER_ROUND,
  decimalScore,
  formatScore,
  jitter,
  sway,
  targetAmp,
} from "./scoring";
import { FACE_INSET, RING_UNIT, TargetFace, toCardPct, type Hole, type Shooter } from "./TargetFace";

const G = HERO.game;
const ZOOM = 1.9; // scope magnification
const LENS = 0.15; // scope radius as a fraction of the card width
const PANEL =
  "rise mt-4 border border-steel bg-ink/95 p-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)] backdrop-blur-sm sm:p-5 lg:mt-0";

type Phase = "ready" | "shooting" | "handoff" | "result";
type Shot = Hole & { onCard: boolean };
type Pop = { id: number; x: number; y: number; score: number };

const coarse = {
  subscribe(fn: () => void) {
    const m = window.matchMedia("(pointer: coarse)");
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  },
  get: () => window.matchMedia("(pointer: coarse)").matches,
  server: () => false,
};

const total = (shots: Shot[], who: Shooter) =>
  Math.round(shots.filter((s) => s.player === who).reduce((t, s) => t + s.score, 0) * 10) / 10;

function verdict(t: number) {
  return (G.verdicts.find((v) => t >= v.min) ?? G.verdicts[G.verdicts.length - 1]).text;
}

/**
 * "Take your first shot": a hanging paper target with a scope that sways like a real
 * hold. Mouse: aim, hold still to steady, click to fire. Touch: tap, the scope settles
 * for a beat, then fires (never blocks page scrolling). Keyboard: Enter/Space.
 * Solo rounds of three, or a Blue-vs-Red duel on the same card.
 */
export function TargetGame() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [mode, setMode] = useState<"solo" | "duel">("solo");
  const [turn, setTurn] = useState<Shooter>("solo");
  const [steady, setSteady] = useState(false);
  const [announce, setAnnounce] = useState("");
  const isTouch = useSyncExternalStore(coarse.subscribe, coarse.get, coarse.server);

  const card = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const reticle = useRef<HTMLDivElement>(null);
  const recoil = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const live = useRef({ phase, turn, mode });
  const shotCount = useRef(0);
  const nextId = useRef(1);

  useEffect(() => {
    live.current = { phase, turn, mode };
  }, [phase, turn, mode]);

  const holes = useMemo(() => shots.filter((s) => s.onCard), [shots]);

  // ------------------------------------------------------------ aiming + firing
  useEffect(() => {
    const el = face.current;
    const cardEl = card.current;
    const lensEl = lens.current;
    const retEl = reticle.current;
    if (!el || !cardEl || !lensEl || !retEl) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = { px: 0, py: 0, ax: 0, ay: 0, amp: AMP_UNSTEADY, lastMove: 0, raf: 0, busy: false, steady: false };
    let down: { x: number; y: number; t: number } | null = null;
    const timers: number[] = [];

    const size = () => {
      const W = el.offsetWidth;
      return { W, R1: W * (1 - 2 * FACE_INSET) * RING_UNIT, r: W * LENS };
    };
    const canShoot = () => {
      const p = live.current.phase;
      return (p === "ready" || p === "shooting") && shotCount.current < SHOTS_PER_ROUND;
    };
    const show = (on: boolean) => {
      // the scope is the cursor while it's up; otherwise let the site crosshair show
      if (on) el.dataset.cursor = "none";
      else delete el.dataset.cursor;
      gsap.to([lensEl, retEl], { opacity: on ? 1 : 0, duration: 0.16, overwrite: true });
    };
    const zoomed = () => {
      const s = el.getBoundingClientRect().width / el.offsetWidth;
      return s > 1.04 || s < 0.96; // the scroll transition is scaling the card
    };
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const s = r.width / el.offsetWidth || 1;
      return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
    };

    const frame = (now: number) => {
      a.raf = 0;
      if (zoomed() || !canShoot()) {
        show(false);
        return;
      }
      const { R1, r } = size();
      a.amp += ((reduce ? 0 : targetAmp(now - a.lastMove)) - a.amp) * 0.08;
      const off = reduce ? { x: 0, y: 0 } : sway(now / 1000, a.amp);
      a.ax = a.px + off.x * R1;
      a.ay = a.py + off.y * R1;
      retEl.style.width = retEl.style.height = `${r * 2}px`;
      retEl.style.transform = `translate3d(${a.ax - r}px, ${a.ay - r}px, 0)`;
      lensEl.style.clipPath = `circle(${r / ZOOM}px at ${a.ax}px ${a.ay}px)`;
      lensEl.style.transformOrigin = `${a.ax}px ${a.ay}px`;
      const isSteady = a.amp < AMP_STEADY * 1.6;
      if (isSteady !== a.steady) {
        a.steady = isSteady;
        retEl.dataset.steady = isSteady ? "1" : "0";
        setSteady(isSteady);
      }
      a.raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!a.raf) a.raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(a.raf);
      a.raf = 0;
    };

    const endTurn = () => {
      const s = live.current;
      show(false);
      stop();
      setPhase(s.mode === "duel" && s.turn === "blue" ? "handoff" : "result");
    };

    const fire = (x: number, y: number, touch = false) => {
      if (!canShoot()) return;
      shotCount.current += 1;
      const n = shotCount.current;
      const { W, R1 } = size();
      const ux = (x - W / 2) / R1;
      const uy = (y - W / 2) / R1;
      const score = decimalScore(Math.hypot(ux, uy));
      const id = nextId.current++;
      const who = live.current.turn;
      const onCard = Math.abs(ux) < 1.24 && Math.abs(uy) < 1.24;
      setShots((prev) => [...prev, { id, x: ux, y: uy, seed: id * 7 + 3, player: who, score, onCard }]);
      setPops((prev) => [...prev, { id, x: ux, y: uy, score }]);
      timers.push(window.setTimeout(() => setPops((prev) => prev.filter((p) => p.id !== id)), 1250));
      if (live.current.phase === "ready") setPhase("shooting");

      sfx("shot", { jitter: 0.05 });
      timers.push(window.setTimeout(() => sfx("hit", { gain: 0.5 }), 70));
      if (touch) navigator.vibrate?.(14);
      if (!reduce) {
        gsap.fromTo(
          recoil.current,
          { y: -18, rotation: -4 },
          { y: 0, rotation: 0, duration: 0.55, ease: "elastic.out(1, 0.42)" },
        );
        gsap.fromTo(
          cardEl,
          { x: 0, rotation: 0 },
          {
            keyframes: [
              { x: -3, rotation: -0.5, duration: 0.05 },
              { x: 2, rotation: 0.35, duration: 0.06 },
              { x: 0, rotation: 0, duration: 0.4, ease: "elastic.out(1, 0.4)" },
            ],
          },
        );
        gsap.fromTo(flash.current, { opacity: 0.16 }, { opacity: 0, duration: 0.18, ease: "power2.out" });
      }
      const left = SHOTS_PER_ROUND - n;
      setAnnounce(
        `${G.shotLabel} ${n}: ${score ? formatScore(score) : G.miss}.${left ? ` ${G.shotsLeft(left)}.` : ""}`,
      );
      if (n === SHOTS_PER_ROUND) timers.push(window.setTimeout(endTurn, 750));
    };

    const touchShot = (x: number, y: number) => {
      if (a.busy || !canShoot() || zoomed()) return;
      a.busy = true;
      a.px = x;
      a.py = y;
      a.lastMove = performance.now();
      a.amp = AMP_UNSTEADY * 0.8;
      show(true);
      start();
      timers.push(
        window.setTimeout(() => fire(a.ax, a.ay, true), 380),
        window.setTimeout(() => {
          if (canShoot()) show(false);
          stop();
          a.busy = false;
        }, 780),
      );
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const p = local(e);
      a.px = p.x;
      a.py = p.y;
      a.lastMove = performance.now();
      if (canShoot() && !zoomed()) {
        show(true);
        start();
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const p = local(e);
      a.px = p.x;
      a.py = p.y;
      a.lastMove = performance.now();
      if (canShoot() && !zoomed()) {
        if (!a.raf) show(true);
        start();
      }
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      show(false);
      stop();
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        if (e.button === 0 && a.raf) fire(a.ax, a.ay);
        return;
      }
      down = { ...local(e), t: performance.now() };
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || !down) return;
      const p = local(e);
      if (performance.now() - down.t < 450 && Math.hypot(p.x - down.x, p.y - down.y) < 14) touchShot(p.x, p.y);
      down = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const { W, R1 } = size();
      const j = jitter(0.09);
      fire(W / 2 + j.x * R1, W / 2 + j.y * R1);
    };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("keydown", onKey);
    return () => {
      stop();
      timers.forEach((t) => window.clearTimeout(t));
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("keydown", onKey);
    };
  }, []);

  // sharpshooter bell
  const soloTotal = total(shots, "solo");
  const sharp = mode === "solo" && phase === "result" && soloTotal >= 30;
  useEffect(() => {
    if (sharp) sfx("bell", { gain: 0.5 });
  }, [sharp]);

  // ------------------------------------------------------------ round controls
  const reset = (nextMode: "solo" | "duel") => {
    shotCount.current = 0;
    setShots([]);
    setPops([]);
    setMode(nextMode);
    setTurn(nextMode === "duel" ? "blue" : "solo");
    setPhase("ready");
    setAnnounce(nextMode === "duel" ? G.duel.blueTurn : "");
    face.current?.focus({ preventScroll: true });
  };
  const redTurn = () => {
    shotCount.current = 0;
    setTurn("red");
    setPhase("shooting");
    setAnnounce(G.duel.redTurn);
    face.current?.focus({ preventScroll: true });
  };

  const blueT = total(shots, "blue");
  const redT = total(shots, "red");
  const shareText = (score: string) =>
    `https://wa.me/?text=${encodeURIComponent(G.share(score, typeof window === "undefined" ? "" : window.location.origin))}`;

  const mine = shots.filter((s) => s.player === turn);
  const left = SHOTS_PER_ROUND - mine.length;
  const prompt =
    phase === "ready"
      ? mode === "duel"
        ? G.duel.blueTurn
        : isTouch
          ? G.prompt.touch
          : G.prompt.desktop
      : phase === "shooting"
        ? `${G.shotsLeft(Math.max(0, left))}${isTouch ? "" : ` · ${steady ? G.steadied : G.steady}`}`
        : " ";

  const rows: { who: Shooter; label: string; tone: string }[] =
    mode === "duel"
      ? [
          { who: "blue", label: G.duel.blue, tone: "text-blue" },
          { who: "red", label: G.duel.red, tone: "text-red" },
        ]
      : [{ who: "solo", label: G.shotLabel, tone: "text-mute" }];

  return (
    <div className="relative mx-auto w-full max-w-[500px]">
      {/* header: whose turn + shots left */}
      <div data-hero-in data-hero="stage-ui" className="mb-5 flex items-center justify-between gap-4">
        <span className="eyebrow text-mute">
          {mode === "duel" ? (
            <span className={turn === "red" ? "text-red" : "text-blue"}>
              Player {turn === "red" ? G.duel.red : G.duel.blue}
            </span>
          ) : (
            "Lane 01 · Practice"
          )}
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: SHOTS_PER_ROUND }, (_, i) => (
            <Pellet
              key={i}
              className={`h-2.5 w-auto transition-colors ${i < left && phase !== "result" && phase !== "handoff" ? "text-red" : "text-steel"}`}
            />
          ))}
        </span>
      </div>

      {/* wire, clips, card */}
      <div data-hero="card" className="relative z-10">
        <span aria-hidden className="absolute -top-7 right-[-30%] left-[-30%] h-px bg-steel" />
        <span aria-hidden className="absolute -top-7 left-[16%] z-10 h-10 w-5 border border-black/40 bg-ink-3" />
        <span aria-hidden className="absolute -top-7 right-[16%] z-10 h-10 w-5 border border-black/40 bg-ink-3" />
        <div
          ref={card}
          className="relative aspect-square shadow-[0_50px_90px_-40px_rgb(0_0_0/0.95),0_0_0_1px_rgb(0_0_0/0.25)]"
        >
          <div
            ref={face}
            tabIndex={0}
            role="button"
            aria-label={G.keyboard}
            aria-disabled={phase === "result" || phase === "handoff"}
            data-sfx="none"
            className="absolute inset-0 cursor-crosshair touch-manipulation outline-offset-4"
          >
            <TargetFace holes={holes} />
            {/* the scope: a magnified copy of the card, clipped to a circle at the aim point */}
            <div
              ref={lens}
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-0"
              style={{ transform: `scale(${ZOOM})`, clipPath: "circle(0px at 50% 50%)" }}
            >
              <TargetFace holes={holes} />
            </div>
            <div
              ref={reticle}
              aria-hidden
              className="group pointer-events-none absolute top-0 left-0 opacity-0"
              data-steady="0"
            >
              <div ref={recoil} className="relative size-full">
                <div className="absolute inset-0 rounded-full border-[5px] border-ink-0 shadow-[0_0_0_1px_rgb(239_233_220/0.55),0_14px_30px_-6px_rgb(0_0_0/0.55)]" />
                <Reticle
                  ring={false}
                  className="absolute inset-[5%] text-ink-0/85 transition-colors duration-300 [filter:drop-shadow(0_0_1.2px_rgb(239_233_220))_drop-shadow(0_0_0.6px_rgb(239_233_220))] group-data-[steady=1]:text-blue-deep"
                />
                <span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red" />
              </div>
            </div>
            <div ref={flash} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />
          </div>

          {/* score pops */}
          {pops.map((p) => (
            <span
              key={p.id}
              aria-hidden
              className={`score-pop data pointer-events-none absolute z-10 rounded-tag px-1.5 py-0.5 text-sm font-semibold ${
                p.score >= 10 ? "bg-red-cta text-white" : "bg-ink text-bone"
              }`}
              style={{ left: `${toCardPct(p.x)}%`, top: `${toCardPct(p.y)}%` }}
            >
              {p.score ? formatScore(p.score) : G.miss}
            </span>
          ))}
        </div>

        {/* Result / handoff panel. Phones: in flow under the card. Desktop: hangs off the
            card's lower edge so the shot group stays visible. Always mounted (empty when
            idle) so the scroll zoom can fade it with the rest of the stage UI. */}
        <div data-hero="stage-ui" className="relative z-20 lg:absolute lg:inset-x-[5%] lg:-bottom-[15%]">
          {phase === "result" && mode === "solo" && (
            <div data-overlay className={PANEL}>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="flex items-baseline gap-2.5">
                  <span className="eyebrow text-mute">{G.resultTitle}</span>
                  <span className="data text-4xl text-bone">{formatScore(soloTotal)}</span>
                  <span className="data text-xs text-mute">{G.outOf}</span>
                </p>
                {sharp && (
                  <span className="stamp inline-block border-2 border-red px-2 py-0.5 font-stencil text-lg font-extrabold text-red uppercase">
                    {G.sharpshooter}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm text-bone/90">{verdict(soloTotal)}</p>
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <ButtonLink href="/book">{HERO.cta}</ButtonLink>
                <Button variant="secondary" icon="none" onClick={() => reset("solo")}>
                  {G.again}
                </Button>
              </div>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <button
                  type="button"
                  onClick={() => reset("duel")}
                  className="eyebrow text-blue underline underline-offset-4"
                >
                  {G.duel.invite}
                </button>
                <a
                  href={shareText(formatScore(soloTotal))}
                  target="_blank"
                  rel="noreferrer"
                  className="eyebrow inline-flex items-center gap-1.5 text-mute hover:text-bone"
                >
                  <WhatsAppIcon className="size-4" /> {G.shareLabel}
                </a>
              </div>
            </div>
          )}

          {phase === "handoff" && (
            <div data-overlay className={PANEL}>
              <span className="eyebrow text-blue">Player Blue · {formatScore(blueT)}</span>
              <p className="font-display mt-2 text-2xl leading-none font-extrabold uppercase sm:text-3xl">
                {G.duel.redTurn}
              </p>
              <Button className="mt-4" icon="crosshair" onClick={redTurn}>
                {G.duel.redGo}
              </Button>
            </div>
          )}

          {phase === "result" && mode === "duel" && (
            <div data-overlay className={PANEL}>
              <div className="grid grid-cols-2 gap-4">
                {(
                  [
                    ["blue", blueT],
                    ["red", redT],
                  ] as const
                ).map(([who, t]) => (
                  <div key={who} className={who === "red" ? "text-right" : ""}>
                    <span className={`eyebrow ${who === "blue" ? "text-blue" : "text-red"}`}>
                      Player {who === "blue" ? G.duel.blue : G.duel.red}
                    </span>
                    <p
                      className={`data mt-1 text-3xl ${
                        (who === "blue" ? blueT > redT : redT > blueT) ? "text-bone" : "text-mute"
                      }`}
                    >
                      {formatScore(t)}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-bone/90">
                {blueT === redT
                  ? G.duel.tie
                  : G.duel.win(blueT > redT ? "Blue" : "Red", formatScore(Math.abs(blueT - redT)))}
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <ButtonLink href="/book">{G.duel.cta}</ButtonLink>
                <Button variant="secondary" icon="none" onClick={() => reset("duel")}>
                  Rematch
                </Button>
              </div>
              <a
                href={shareText(`${formatScore(blueT)} vs ${formatScore(redT)}`)}
                target="_blank"
                rel="noreferrer"
                className="eyebrow mt-3.5 inline-flex items-center gap-1.5 text-mute hover:text-bone"
              >
                <WhatsAppIcon className="size-4" /> {G.shareLabel}
              </a>
            </div>
          )}
        </div>
      </div>

      {/* scoreboard */}
      <div data-hero-in data-hero="stage-ui" className="mt-5 flex flex-col gap-1.5">
        {rows.map((row) => {
          const list = shots.filter((s) => s.player === row.who);
          return (
            <div
              key={row.who}
              className="grid grid-cols-[3.5rem_repeat(3,1fr)_4.5rem] items-baseline gap-2 border-b border-steel/60 pb-1.5"
            >
              <span className={`eyebrow ${row.tone}`}>{row.label}</span>
              {Array.from({ length: SHOTS_PER_ROUND }, (_, i) => (
                <span key={i} className={`data text-sm ${list[i] ? "text-bone" : "text-steel"}`}>
                  {list[i] ? (list[i].score ? formatScore(list[i].score) : G.miss) : "—"}
                </span>
              ))}
              <span className="data text-right text-sm text-bone">
                {list.length ? formatScore(total(shots, row.who)) : "—"}
                <span className="sr-only"> {G.totalLabel}</span>
              </span>
            </div>
          );
        })}
        <p className="eyebrow mt-2 min-h-4 text-mute">{prompt}</p>
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      <span className="sr-only">Maximum {MAX_ROUND}</span>
    </div>
  );
}

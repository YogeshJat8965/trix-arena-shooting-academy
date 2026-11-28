import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowRightIcon, CrosshairIcon } from "./icons";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";
type Tone = "ink" | "paper";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  /** Trailing icon. Primary defaults to a crosshair that "locks" on hover. */
  icon?: "crosshair" | "arrow" | "none";
  tone?: Tone;
  children: ReactNode;
};

// Cut-corner silhouette, like a stencilled ammo-crate plate. Class strings are written
// out in full so Tailwind can see them.
const NOTCH = "[clip-path:polygon(0_0,calc(100%_-_12px)_0,100%_12px,100%_100%,12px_100%,0_calc(100%_-_12px))]";
const NOTCH_INNER =
  "before:[clip-path:polygon(0_0,calc(100%_-_12px)_0,100%_12px,100%_100%,12px_100%,0_calc(100%_-_12px))]";

const SIZES: Record<Size, string> = {
  md: "h-12 px-5 text-[0.95rem] gap-3",
  lg: "h-14 px-7 text-[1.05rem] gap-3.5",
};

const BASE =
  "group/btn relative inline-flex items-center justify-center whitespace-nowrap font-sans font-semibold uppercase tracking-[0.08em] [font-stretch:112%] select-none transition-[color,box-shadow,background-color] duration-200 ease-snap disabled:pointer-events-none disabled:opacity-40";

const VARIANTS: Record<Variant, Record<Tone, string>> = {
  primary: {
    ink: `${NOTCH} bg-red-cta text-white disabled:bg-steel hover:shadow-[inset_0_0_0_2px_rgb(255_255_255/0.22)] active:translate-y-px`,
    paper: `${NOTCH} bg-red-cta text-white disabled:bg-steel hover:shadow-[inset_0_0_0_2px_rgb(255_255_255/0.22)] active:translate-y-px`,
  },
  // 1px notched outline: outer layer is the "border", ::before is the fill inset by 1px.
  secondary: {
    ink: `${NOTCH} ${NOTCH_INNER} bg-bone/40 text-bone before:absolute before:inset-px before:bg-ink before:transition-colors before:content-[''] hover:bg-bone hover:text-ink hover:before:bg-bone`,
    paper: `${NOTCH} ${NOTCH_INNER} bg-paper-ink/45 text-paper-ink before:absolute before:inset-px before:bg-paper before:transition-colors before:content-[''] hover:bg-paper-ink hover:text-paper hover:before:bg-paper-ink`,
  },
  ghost: {
    ink: "px-1! text-bone underline decoration-1 underline-offset-[6px] hover:decoration-red",
    paper: "px-1! text-paper-ink underline decoration-1 underline-offset-[6px] hover:decoration-red-deep",
  },
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  tone = "ink",
}: { variant?: Variant; size?: Size; tone?: Tone } = {}) {
  return `${BASE} ${SIZES[size]} ${VARIANTS[variant][tone]}`;
}

export function Button({
  variant = "primary",
  size = "md",
  icon,
  tone = "ink",
  className = "",
  children,
  ...rest
}: Props) {
  const ic = icon ?? (variant === "primary" ? "crosshair" : variant === "secondary" ? "arrow" : "none");
  return (
    <button className={`${buttonClasses({ variant, size, tone })} ${className}`} data-sfx="click" {...rest}>
      <span className="relative">{children}</span>
      {ic === "crosshair" && (
        <CrosshairIcon className="relative size-5 transition-transform duration-500 ease-snap group-hover/btn:scale-110 group-hover/btn:rotate-90" />
      )}
      {ic === "arrow" && (
        <ArrowRightIcon className="relative size-5 transition-transform duration-300 ease-snap group-hover/btn:translate-x-1" />
      )}
    </button>
  );
}

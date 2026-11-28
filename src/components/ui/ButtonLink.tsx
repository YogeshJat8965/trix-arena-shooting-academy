import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { buttonClasses } from "./Button";
import { ArrowRightIcon, CrosshairIcon } from "./icons";

type Props = Omit<ComponentProps<typeof Link>, "className" | "children"> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "lg";
  tone?: "ink" | "paper";
  icon?: "crosshair" | "arrow" | "none";
  className?: string;
  children: ReactNode;
};

/** A link styled as a Button (same notched plates, same hover language). */
export function ButtonLink({
  variant = "primary",
  size = "md",
  tone = "ink",
  icon,
  className = "",
  children,
  ...rest
}: Props) {
  const ic = icon ?? (variant === "primary" ? "crosshair" : variant === "secondary" ? "arrow" : "none");
  return (
    <Link className={`${buttonClasses({ variant, size, tone })} ${className}`} data-sfx="click" {...rest}>
      <span className="relative">{children}</span>
      {ic === "crosshair" && (
        <CrosshairIcon className="relative size-5 transition-transform duration-500 ease-snap group-hover/btn:scale-110 group-hover/btn:rotate-90" />
      )}
      {ic === "arrow" && (
        <ArrowRightIcon className="relative size-5 transition-transform duration-300 ease-snap group-hover/btn:translate-x-1" />
      )}
    </Link>
  );
}

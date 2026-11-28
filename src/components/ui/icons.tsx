import type { SVGProps } from "react";

// Custom icon set (no icon pack): 24 px grid, 1.6 px strokes, square-ish caps to
// match the stencil/range language.
type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function Base({ title, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      strokeLinejoin="miter"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function CrosshairIcon(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2.5V7M12 17V21.5M2.5 12H7M17 12H21.5" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </Base>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 12H19M13.5 6.5L19 12L13.5 17.5" />
    </Base>
  );
}

/** Ear protection = sound ON (you hear the range, safely). */
export function EarmuffsIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5.5 12V10.5A6.5 6.5 0 0 1 18.5 10.5V12" />
      <rect x="3" y="11.5" width="4.5" height="7.5" rx="1.6" />
      <rect x="16.5" y="11.5" width="4.5" height="7.5" rx="1.6" />
      <path d="M9.8 13.2Q10.8 15.2 9.8 17.2M12.6 12.4Q14.2 15.2 12.6 18" strokeLinecap="round" />
    </Base>
  );
}

/** Sound OFF: earmuffs with a slash. */
export function EarmuffsOffIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5.5 12V10.5A6.5 6.5 0 0 1 18.5 10.5V12" />
      <rect x="3" y="11.5" width="4.5" height="7.5" rx="1.6" />
      <rect x="16.5" y="11.5" width="4.5" height="7.5" rx="1.6" />
      <path d="M3 3L21 21" />
    </Base>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6.5 3.5H9.5L11 8L8.8 9.4C9.8 11.6 12.4 14.2 14.6 15.2L16 13L20.5 14.5V17.5C20.5 19 19.3 20.5 17.5 20.4C10.2 19.9 4.1 13.8 3.6 6.5C3.5 4.7 5 3.5 6.5 3.5Z" />
    </Base>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3L19.5 6V11.5C19.5 16 16.4 19.4 12 21C7.6 19.4 4.5 16 4.5 11.5V6Z" />
      <path d="M8.5 12.2L11 14.6L15.8 9.6" />
    </Base>
  );
}

/** WhatsApp: speech bubble with a handset (own drawing, recognisable at 16–24 px). */
export function WhatsAppIcon(props: IconProps) {
  return (
    <Base {...props} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.2 19.8L5.3 16A8.2 8.2 0 1 1 8.2 18.8Z" />
      <path
        d="M9 8.6C9 8.1 9.4 7.7 9.9 7.8L10.6 8C10.9 8.1 11.1 8.4 11 8.7L10.8 9.6C11.3 10.8 12.2 11.8 13.4 12.3L14.3 12C14.6 11.9 14.9 12.1 15 12.4L15.2 13.1C15.3 13.6 14.9 14 14.4 14C11.4 13.9 9.1 11.6 9 8.6Z"
        fill="currentColor"
        stroke="none"
      />
    </Base>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3.5 7H20.5M3.5 12H14M3.5 17H20.5" />
    </Base>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5" />
    </Base>
  );
}

export function MapPinIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 21C12 21 18.5 14.8 18.5 9.8A6.5 6.5 0 0 0 5.5 9.8C5.5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </Base>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7V12L15.2 14" />
    </Base>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" />
      <path d="M3.5 6.5L12 13L20.5 6.5" />
    </Base>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 20V5M6.5 10.5L12 5L17.5 10.5" />
    </Base>
  );
}

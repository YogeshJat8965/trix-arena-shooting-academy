"use client";

import { useEffect, useId, useRef } from "react";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A popup inside the booking panel (the site's own, never the browser's): it covers just
 * the panel, keeps Tab inside, and Escape or a tap outside closes it without closing the
 * booking. The first action gets focus.
 */
export function FlowDialog({
  eyebrow,
  title,
  children,
  actions,
  onClose,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  /** Buttons / links, first one is the main action. */
  actions: React.ReactNode;
  onClose: () => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(`[data-actions] ${FOCUSABLE}`)?.focus();
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    // capture, so Escape closes this popup and not the booking drawer behind it
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab" && box.current) {
        const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!box.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-30 flex items-end justify-center bg-ink-0/85 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={box}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-b`}
        className="flex max-h-full w-full flex-col gap-5 overflow-y-auto border-t border-blue/50 bg-ink-2 p-5 sm:border sm:p-6"
      >
        <div>
          <p className="eyebrow text-blue">{eyebrow}</p>
          <h3 id={`${id}-t`} className="font-display mt-1 text-3xl leading-none font-extrabold uppercase">
            {title}
          </h3>
        </div>
        <div id={`${id}-b`} className="flex flex-col gap-3 text-sm text-bone">
          {children}
        </div>
        <div data-actions className="flex flex-col gap-2">
          {actions}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The owner page's own popup (instead of the browser's confirm / prompt boxes): a dark
 * panel over a dimmed page, a sheet from the bottom on phones. Escape or a tap outside
 * closes it (not while busy), Tab stays inside, the page behind doesn't scroll, and focus
 * goes back to where it was when it closes.
 */
export function Modal({
  labelledBy,
  describedBy,
  danger = false,
  busy = false,
  onClose,
  children,
}: {
  labelledBy: string;
  describedBy?: string;
  /** Red border: something that can't be undone. */
  danger?: boolean;
  busy?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-0/85 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={box}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`flex max-h-[92dvh] w-full max-w-lg flex-col gap-5 overflow-y-auto border bg-ink-2 p-5 sm:p-6 ${
          danger ? "border-red/60" : "border-blue/50"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export type ConfirmOptions = {
  /** Small label above the title ("Payment", "Staff"). */
  eyebrow: string;
  title: string;
  /** A box with what it's about (booking code, name, time). */
  details?: React.ReactNode;
  /** What happens if they go ahead. */
  body?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Can't be undone / takes something away: red, and the safe button has focus. */
  danger?: boolean;
};

export function ConfirmDialog({
  eyebrow,
  title,
  details,
  body,
  confirmLabel,
  cancelLabel = "Cancel",
  danger = false,
  onAnswer,
}: ConfirmOptions & { onAnswer: (yes: boolean) => void }) {
  const id = useId();
  const yes = useRef<HTMLButtonElement>(null);
  const no = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    (danger ? no : yes).current?.focus();
  }, [danger]);

  return (
    <Modal
      labelledBy={`${id}-t`}
      describedBy={body ? `${id}-b` : undefined}
      danger={danger}
      onClose={() => onAnswer(false)}
    >
      <div>
        <p className={`eyebrow ${danger ? "text-red" : "text-blue"}`}>{eyebrow}</p>
        <h2 id={`${id}-t`} className="font-display mt-1 text-3xl leading-none font-extrabold uppercase">
          {title}
        </h2>
      </div>
      {details && <div className="border border-steel bg-ink p-3 text-sm">{details}</div>}
      {body && (
        <div id={`${id}-b`} className="text-sm text-bone">
          {body}
        </div>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          ref={no}
          type="button"
          onClick={() => onAnswer(false)}
          className="eyebrow border border-steel px-5 py-3 text-bone hover:border-bone/60"
        >
          {cancelLabel}
        </button>
        <button
          ref={yes}
          type="button"
          onClick={() => onAnswer(true)}
          className={`eyebrow px-5 py-3 ${danger ? "bg-red-cta text-white" : "bg-bone text-ink"}`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/**
 * `const [confirm, dialog] = useConfirm()`; render `{dialog}`, then
 * `if (!(await confirm({ … }))) return;` — the site's own version of window.confirm.
 */
export function useConfirm() {
  const [open, setOpen] = useState<(ConfirmOptions & { resolve: (yes: boolean) => void }) | null>(null);
  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => setOpen({ ...o, resolve })), []);
  const dialog = open ? (
    <ConfirmDialog
      {...open}
      onAnswer={(yes) => {
        open.resolve(yes);
        setOpen(null);
      }}
    />
  ) : null;
  return [confirm, dialog] as const;
}

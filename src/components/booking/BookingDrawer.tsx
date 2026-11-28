"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { startScroll, stopScroll } from "@/components/shell/SmoothScroll";
import { BookingFlow } from "./BookingFlow";

/**
 * Opens the booking flow in place, from any "Book" link on the site (links to /book).
 * Desktop: a side panel from the right. Phones: a sheet from the bottom. Native <dialog>
 * gives focus trapping and Esc; the browser Back button closes it too. Without
 * JavaScript the links simply go to /book.
 */
export function BookingDrawer() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const pushed = useRef(false);
  const [session, setSession] = useState<{ id: number; pkg: string | null } | null>(null);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      history.back(); // popstate below finishes the close
    } else setSession(null);
  }, []);

  // intercept clicks on /book links
  useEffect(() => {
    if (pathname === "/book") return;
    // Capture phase: runs before next/link's own handler (which would navigate to /book),
    // and stops the event there so only the drawer opens.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname !== "/book") return;
      e.preventDefault();
      e.stopPropagation();
      setSession({ id: Date.now(), pkg: url.searchParams.get("package") });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname]);

  // open / close the dialog with the session
  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    if (session && !dlg.open) {
      dlg.showModal();
      stopScroll();
      history.pushState({ trixBooking: true }, "");
      pushed.current = true;
    }
    if (!session && dlg.open) {
      dlg.close();
      delete dlg.dataset.lifted;
      startScroll();
    }
  }, [session]);

  // Back button closes the drawer
  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      setSession(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Book a lane"
      className="booking-dialog m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-ink-0/70 backdrop:backdrop-blur-sm"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {session && (
        <div className="booking-panel absolute inset-x-0 bottom-0 h-[92dvh] overflow-hidden border-t border-steel bg-ink shadow-[0_-30px_80px_rgb(0_0_0/0.6)] sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:w-[540px] sm:border-t-0 sm:border-l">
          <BookingFlow key={session.id} initialPackage={session.pkg} onClose={close} />
        </div>
      )}
    </dialog>
  );
}

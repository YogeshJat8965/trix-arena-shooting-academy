"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import images from "@/content/images.generated.json";
import { ArrowRightIcon, CloseIcon } from "@/components/ui/icons";
import { Photo, type PhotoKey } from "@/components/ui/Photo";
import { startScroll, stopScroll } from "@/components/shell/SmoothScroll";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Range photos as a masonry wall of "frames". Each opens a full-screen lightbox (native
 * <dialog>: focus trap, Esc to close) with arrow-key / button navigation.
 */
export function GalleryGrid({ keys }: { keys: PhotoKey[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const open = index !== null;

  const go = useCallback(
    (d: number) => setIndex((i) => (i === null ? i : (i + d + keys.length) % keys.length)),
    [keys.length],
  );

  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      stopScroll();
    }
    if (!open && dlg.open) dlg.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const current = index === null ? null : keys[index];
  return (
    <>
      <ul className="columns-2 gap-3 sm:gap-4 lg:columns-3">
        {keys.map((k, i) => {
          const img = images[k];
          return (
            <li key={k} data-reveal="up" className="mb-3 break-inside-avoid sm:mb-4">
              <button
                type="button"
                onClick={() => setIndex(i)}
                className="group/ph relative block w-full overflow-hidden border border-ink-3 text-left"
                style={{ aspectRatio: `${img.width} / ${img.height}` }}
                aria-label={`Open photo ${i + 1}: ${img.alt}`}
              >
                <Photo
                  k={k}
                  sizes="(min-width: 1024px) 460px, 48vw"
                  className="transition-transform duration-700 ease-snap group-hover/ph:scale-[1.04]"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 bg-ink/0 transition-colors duration-300 group-hover/ph:bg-ink/25"
                />
                <span aria-hidden className="data absolute top-2.5 left-3 text-[0.65rem] text-bone/80">
                  FR {pad(i + 1)}
                </span>
                {/* viewfinder corners lock on hover */}
                {[
                  "top-2 left-2 border-t-2 border-l-2",
                  "top-2 right-2 border-t-2 border-r-2",
                  "bottom-2 left-2 border-b-2 border-l-2",
                  "right-2 bottom-2 border-r-2 border-b-2",
                ].map((c) => (
                  <span
                    key={c}
                    aria-hidden
                    className={`absolute size-4 border-red opacity-0 transition-[opacity,scale] duration-300 ease-snap group-hover/ph:scale-100 group-hover/ph:opacity-100 ${c} scale-150`}
                  />
                ))}
              </button>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => {
          setIndex(null);
          startScroll();
        }}
        onClick={(e) => e.target === e.currentTarget && setIndex(null)}
        aria-label="Photo viewer"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink-0/96 p-0 text-bone backdrop:bg-ink-0/80"
      >
        {current && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
              <span className="data text-sm text-mute">
                FR {pad((index ?? 0) + 1)} <span className="text-steel">/ {pad(keys.length)}</span>
              </span>
              <button
                type="button"
                onClick={() => setIndex(null)}
                className="inline-flex size-11 items-center justify-center border border-steel"
                aria-label="Close photo viewer"
                autoFocus
              >
                <CloseIcon className="size-5" />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-5 sm:px-20">
              <div key={current} className="rise relative h-full max-h-[78vh] w-full max-w-[1200px]">
                <Photo k={current} sizes="100vw" className="object-contain!" />
              </div>
              <button
                type="button"
                onClick={() => go(-1)}
                className="absolute top-1/2 left-3 inline-flex size-12 -translate-y-1/2 rotate-180 items-center justify-center border border-steel bg-ink/70 sm:left-6"
                aria-label="Previous photo"
              >
                <ArrowRightIcon className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                className="absolute top-1/2 right-3 inline-flex size-12 -translate-y-1/2 items-center justify-center border border-steel bg-ink/70 sm:right-6"
                aria-label="Next photo"
              >
                <ArrowRightIcon className="size-5" />
              </button>
            </div>
            <p className="px-5 py-5 text-center text-sm text-mute sm:px-8">{images[current].alt}</p>
          </div>
        )}
      </dialog>
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerDesk } from "./OwnerDesk";

export const metadata: Metadata = {
  title: "Payments · Trix Arena",
  robots: { index: false, follow: false },
};

/** The owner's private page (/owner/<OWNER_KEY>): verify direct UPI payments. */
export default function OwnerPage() {
  return (
    <main className="min-h-dvh bg-ink px-4 py-6 sm:px-8 sm:py-10">
      <Suspense fallback={<p className="text-mute">Loading…</p>}>
        <OwnerDesk />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerGate } from "./OwnerGate";

export const metadata: Metadata = {
  title: "Bookings · Trix Arena",
  robots: { index: false, follow: false },
};

/** The owner's private page (/owner/<OWNER_KEY>, then a password): every booking, and the balance taken at the counter. */
export default function OwnerPage() {
  return (
    <main className="min-h-dvh bg-ink px-4 py-6 sm:px-8 sm:py-10">
      <Suspense fallback={<p className="text-mute">Loading…</p>}>
        <OwnerGate />
      </Suspense>
    </main>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import { BookingFlow } from "@/components/booking/BookingFlow";

/** Reads ?package= so cards and shared links can preselect an experience. */
export function BookPageFlow() {
  const params = useSearchParams();
  return <BookingFlow variant="page" initialPackage={params.get("package")} />;
}

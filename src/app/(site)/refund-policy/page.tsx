import type { Metadata } from "next";
import { PolicyPage } from "@/components/pages/PolicyPage";
import { REFUNDS } from "@/content/policies";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: REFUNDS.metaTitle,
  description: REFUNDS.description,
  path: REFUNDS.href,
});

export default function Page() {
  return <PolicyPage policy={REFUNDS} lane={12} />;
}

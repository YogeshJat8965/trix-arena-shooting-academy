import type { Metadata } from "next";
import { PolicyPage } from "@/components/pages/PolicyPage";
import { TERMS } from "@/content/policies";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: TERMS.metaTitle,
  description: TERMS.description,
  path: TERMS.href,
});

export default function Page() {
  return <PolicyPage policy={TERMS} lane={10} />;
}

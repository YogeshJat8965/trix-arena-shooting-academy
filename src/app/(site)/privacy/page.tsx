import type { Metadata } from "next";
import { PolicyPage } from "@/components/pages/PolicyPage";
import { PRIVACY } from "@/content/policies";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: PRIVACY.metaTitle,
  description: PRIVACY.description,
  path: PRIVACY.href,
});

export default function Page() {
  return <PolicyPage policy={PRIVACY} lane={11} />;
}

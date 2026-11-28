import { Hero } from "@/components/hero/Hero";
import { Arsenal } from "@/components/sections/Arsenal";
import { Experiences } from "@/components/sections/Experiences";
import { Faq } from "@/components/sections/Faq";
import { Gallery } from "@/components/sections/Gallery";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { RangeTape } from "@/components/sections/RangeTape";
import { Safety } from "@/components/sections/Safety";
import { Visit } from "@/components/sections/Visit";
import { SITE } from "@/content/site";
import { localBusinessJsonLd, pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ description: SITE.description, path: "/" });

/** Home: the whole range, lane by lane. */
export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // structured data for search engines: the range, its hours and packages
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd()).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <RangeTape />
      <Experiences />
      <Arsenal />
      <HowItWorks />
      <Safety />
      <Gallery />
      <Faq />
      <Visit />
    </>
  );
}

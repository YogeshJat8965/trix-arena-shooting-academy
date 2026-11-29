import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders, Big_Shoulders_Stencil, JetBrains_Mono } from "next/font/google";
import { SITE } from "@/content/site";
import { DEFAULT_TITLE, OG_BASE, OG_IMAGE, SITE_URL } from "@/lib/seo";
import "./globals.css";

// Display: condensed, range-signage feel. Optical size axis keeps huge headings crisp.
const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  adjustFontFallback: false, // no metric overrides exist for this family
});

// Stencil cut of the same family, for lane numbers and range commands only. "block":
// the intro's LOAD · READY · FIRE must never flash in a fallback font on slow networks.
const bigShouldersStencil = Big_Shoulders_Stencil({
  variable: "--font-big-shoulders-stencil",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "block",
  adjustFontFallback: false,
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: "%s | Trix Arena" },
  description: SITE.description,
  applicationName: SITE.shortName,
  openGraph: { ...OG_BASE, title: DEFAULT_TITLE, description: SITE.description, url: "/" },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
};

export const viewport: Viewport = {
  themeColor: "#111113",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bigShoulders.variable} ${bigShouldersStencil.variable} ${archivo.variable} ${jetbrainsMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Before first paint: skip the intro for reduced motion, so it never flashes.
            Runs once, synchronously; tiny on purpose. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.pl='done'}catch(e){}",
          }}
        />
        <noscript>
          <style>
            {".preloader{display:none!important}[data-hero-in],[data-hero-line],[data-hero=card]{opacity:1!important}"}
          </style>
        </noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}

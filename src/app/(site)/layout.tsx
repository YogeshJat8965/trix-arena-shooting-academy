import { BookingDrawer } from "@/components/booking/BookingDrawer";
import { Cursor } from "@/components/shell/Cursor";
import { FloatingCtas } from "@/components/shell/FloatingCtas";
import { Footer } from "@/components/shell/Footer";
import { Navbar } from "@/components/shell/Navbar";
import { Preloader } from "@/components/shell/Preloader";
import { ScrollRuler } from "@/components/shell/ScrollRuler";
import { ShellSfx } from "@/components/shell/ShellSfx";
import { SmoothScroll } from "@/components/shell/SmoothScroll";

/** Everything a visitor sees around the pages: bar, footer, cursor, intro, floating CTAs. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="eyebrow fixed top-3 left-3 z-[70] -translate-y-24 bg-bone px-4 py-3 text-ink focus:translate-y-0"
      >
        Skip to content
      </a>
      <SmoothScroll />
      <Preloader />
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
      <FloatingCtas />
      <ScrollRuler />
      <BookingDrawer />
      <Cursor />
      <ShellSfx />
    </>
  );
}

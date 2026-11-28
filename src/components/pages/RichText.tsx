import Link from "next/link";
import { Fragment } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Plain text with [inline links](/href). Internal hrefs use next/link. */
export function RichText({ text, linkClass = "" }: { text: string; linkClass?: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    out.push(text.slice(last, m.index));
    const [, label, href] = m;
    const cls = `underline decoration-1 underline-offset-[0.2em] transition-colors hover:text-red ${linkClass}`;
    out.push(
      href.startsWith("/") ? (
        <Link key={m.index} href={href} prefetch={false} className={cls}>
          {label}
        </Link>
      ) : (
        <a key={m.index} href={href} className={cls} target="_blank" rel="noreferrer">
          {label}
        </a>
      ),
    );
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out.map((n, i) => (typeof n === "string" ? <Fragment key={`t${i}`}>{n}</Fragment> : n))}</>;
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { formatINR } from "@/content/packages";
import { formatPhone } from "@/lib/booking/schema";
import { dateLabel, timeLabel } from "@/lib/booking/slots";
import type { OwnerBooking } from "@/server/booking/service";

type ApiError = { error?: { code: string; message: string } };

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as (T & ApiError) | null;
  if (!res.ok || !data) throw new Error(data?.error?.message ?? "Something went wrong. Try again.");
  return data;
}

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
};

const when = (b: OwnerBooking) => `${dateLabel(b.date).short}, ${timeLabel(b.start)}`;
const wa = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;

/**
 * The owner's payments desk. Each direct-UPI booking shows what to look for in the UPI
 * app (amount, note = booking code, UTR); Verify confirms it (calendar + customer email),
 * Reject frees the lane. Refreshes itself every 30 seconds.
 */
export function OwnerDesk() {
  const { key } = useParams<{ key: string }>();
  const [list, setList] = useState<OwnerBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, { action: "verify" | "reject"; message?: string }>>({});
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    try {
      setList(await post<OwnerBooking[]>("/api/owner/bookings", { key }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load.");
    }
  }, [key]);

  useEffect(() => {
    void load();
    const id = window.setInterval(load, 30_000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const act = async (b: OwnerBooking, action: "verify" | "reject") => {
    if (
      action === "reject" &&
      !window.confirm(`Reject ${b.code}? The lane is freed and ${b.name} is told the payment wasn't found.`)
    )
      return;
    setBusy(b.id);
    try {
      await post("/api/owner/action", { key, bookingId: b.id, action });
      setDone((d) => ({ ...d, [b.id]: { action } }));
      await load();
    } catch (e) {
      setDone((d) => ({ ...d, [b.id]: { action, message: e instanceof Error ? e.message : "Failed." } }));
    } finally {
      setBusy(null);
    }
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/\s+/g, "");
    if (!list || !s) return list ?? [];
    return list.filter((b) =>
      [b.code, b.utr ?? "", b.phone, b.name, String(b.amount)].some((x) =>
        x.toLowerCase().replace(/\s+/g, "").includes(s),
      ),
    );
  }, [list, q]);

  if (error && !list)
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="font-display text-4xl font-extrabold uppercase">Payments</h1>
        <p className="mt-4 text-mute">{error === "Not found." ? "This link isn't valid." : error}</p>
      </div>
    );

  const needs = filtered.filter((b) => b.state === "pending" || b.state === "late");
  const unpaid = filtered.filter((b) => b.state === "unpaid");
  const settled = filtered.filter((b) => b.state === "confirmed" || b.state === "rejected");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow text-red">Trix Arena · owner</span>
          <h1 className="font-display mt-1 text-4xl leading-none font-extrabold uppercase sm:text-5xl">UPI payments</h1>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="eyebrow border border-steel px-4 py-2.5 text-bone hover:border-bone/60"
        >
          Refresh
        </button>
      </header>

      <label className="flex flex-col gap-2">
        <span className="eyebrow text-mute">Find by booking code, UTR, phone, name or amount</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="TRX-4K7P · 431234567890 · 98765…"
          className="border border-steel bg-ink-2 px-3.5 py-3 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none"
        />
      </label>

      {!list ? (
        <p className="text-mute">Loading…</p>
      ) : (
        <>
          <Section
            title="Check these"
            note="The customer says they've paid. Find the amount in your UPI app (note = booking code, or the UTR), then Verify. Not there? Reject."
            empty="Nothing to check right now."
            items={needs}
            render={(b) => <Card key={b.id} b={b} busy={busy === b.id} done={done[b.id]} onAct={act} />}
          />
          <Section
            title="No UTR entered"
            note="Started booking but never entered a UTR. If a payment with this booking code (in the note) reached you, Verify it here."
            empty="None in the last 2 days."
            items={unpaid}
            render={(b) => <Card key={b.id} b={b} busy={busy === b.id} done={done[b.id]} onAct={act} />}
          />
          <Section
            title="Done · last 7 days"
            empty="Nothing yet."
            items={settled}
            render={(b) => <Card key={b.id} b={b} busy={false} done={done[b.id]} onAct={act} />}
          />
        </>
      )}
    </div>
  );
}

function Section({
  title,
  note,
  empty,
  items,
  render,
}: {
  title: string;
  note?: string;
  empty: string;
  items: OwnerBooking[];
  render: (b: OwnerBooking) => React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="eyebrow flex items-center gap-2 text-bone">
        {title} <span className="data text-mute">({items.length})</span>
      </h2>
      {note && <p className="-mt-1 text-sm text-mute">{note}</p>}
      {items.length ? items.map(render) : <p className="border border-steel/50 p-4 text-sm text-mute">{empty}</p>}
    </section>
  );
}

const BADGE: Record<OwnerBooking["state"], [string, string]> = {
  pending: ["Says paid · verify", "border-blue/50 text-blue"],
  late: ["Paid late · lane was full", "border-red/60 text-red"],
  unpaid: ["No UTR", "border-steel text-mute"],
  confirmed: ["Verified", "border-[#25d366]/60 text-[#25d366]"],
  rejected: ["Rejected", "border-steel text-mute"],
};

function Card({
  b,
  busy,
  done,
  onAct,
}: {
  b: OwnerBooking;
  busy: boolean;
  done?: { action: "verify" | "reject"; message?: string };
  onAct: (b: OwnerBooking, action: "verify" | "reject") => void;
}) {
  const [label, tone] = BADGE[b.state];
  const open = b.state === "pending" || b.state === "late" || b.state === "unpaid";
  const confirmMsg = `Hi ${b.name.split(" ")[0]}, your Trix Arena booking ${b.code} (${b.packageName}, ${when(b)}) is confirmed. Please arrive 10 minutes early. See you at the range!`;
  const rejectMsg = `Hi ${b.name.split(" ")[0]}, we couldn't find your UPI payment of ${formatINR(b.amount)} for booking ${b.code}. If money left your account, please send the payment screenshot here.`;
  return (
    <article className="flex flex-col gap-4 border border-steel bg-ink-2 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="data text-2xl tracking-[0.1em] text-bone">{b.code}</p>
          <p className="mt-1 text-sm text-mute">
            {b.packageName} · {when(b)}
          </p>
        </div>
        <div className="text-right">
          <p className="data text-2xl text-bone">{formatINR(b.amount)}</p>
          <span className={`eyebrow mt-1 inline-block border px-2 py-1 text-[0.6rem] ${tone}`}>{label}</span>
        </div>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="eyebrow text-mute">UTR</dt>
        <dd className="data text-bone">{b.utr ?? "not entered"}</dd>
        <dt className="eyebrow text-mute">Name</dt>
        <dd className="text-bone">{b.name}</dd>
        <dt className="eyebrow text-mute">Phone</dt>
        <dd className="flex flex-wrap gap-x-4 gap-y-1">
          <a
            href={`tel:+91${b.phone}`}
            className="inline-flex items-center gap-1.5 text-bone underline-offset-4 hover:underline"
          >
            <PhoneIcon className="size-4 text-mute" /> {formatPhone(b.phone)}
          </a>
          <a
            href={wa(b.phone, `Hi ${b.name.split(" ")[0]}, this is Trix Arena about your booking ${b.code}.`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-bone underline-offset-4 hover:underline"
          >
            <WhatsAppIcon className="size-4 text-mute" /> WhatsApp
          </a>
        </dd>
        <dt className="eyebrow text-mute">Booked</dt>
        <dd className="text-mute">{ago(b.createdAt)}</dd>
      </dl>

      {done?.message && <p className="border border-red/40 bg-red/10 p-3 text-sm text-bone">{done.message}</p>}

      {open && !done?.message && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(b, "verify")}
            className="h-12 bg-[#25d366] font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
          >
            {busy ? "…" : "Verify · paid"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(b, "reject")}
            className="h-12 border border-steel font-sans text-sm font-semibold tracking-[0.08em] text-bone uppercase disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      )}

      {(b.state === "confirmed" || b.state === "rejected") && (
        <a
          href={wa(b.phone, b.state === "confirmed" ? confirmMsg : rejectMsg)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 border border-steel py-3 text-sm text-bone hover:border-bone/60"
        >
          <WhatsAppIcon className="size-4" />
          {b.state === "confirmed" ? "Tell them it's confirmed" : "Tell them it was rejected"}
        </a>
      )}
    </article>
  );
}

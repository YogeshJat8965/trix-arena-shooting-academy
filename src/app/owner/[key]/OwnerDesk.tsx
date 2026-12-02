"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { formatINR } from "@/content/packages";
import { formatPhone } from "@/lib/booking/schema";
import { dateLabel, istNow, timeLabel } from "@/lib/booking/slots";
import type { OwnerBooking } from "@/server/booking/service";
import { OwnerApiError, ownerPost as post } from "./ownerApi";

type Method = NonNullable<OwnerBooking["balanceMethod"]>;
type Tab = "today" | "upcoming" | "past";

const METHODS: { id: Method; label: string }[] = [
  { id: "cash", label: "Cash" },
  { id: "online", label: "Online" },
];
const methodLabel = (m: Method | null) => METHODS.find((x) => x.id === m)?.label ?? "";
const clock = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const wa = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;

/**
 * The owner's desk (/owner/<key>), straight from the database: today's bookings first,
 * what's due at the counter, and one tap (Cash / Online) to record the balance once
 * it's paid. Refreshes itself every 30 seconds and when the tab comes back into focus.
 * Shown only when logged in (OwnerGate); a lapsed session sends it back to the login.
 */
export function OwnerDesk({
  onLoggedOut,
  onChangePassword,
  onLogout,
}: {
  onLoggedOut: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
}) {
  const { key } = useParams<{ key: string }>();
  const [list, setList] = useState<OwnerBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("today");
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const today = istNow(new Date()).date;

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setList(await post<OwnerBooking[]>("/api/owner/bookings", { key }));
      setUpdatedAt(new Date());
      setError(null);
    } catch (e) {
      if (e instanceof OwnerApiError && e.code === "unauthorized") return onLoggedOut();
      setError(e instanceof Error ? e.message : "Couldn't load.");
    } finally {
      setRefreshing(false);
    }
  }, [key, onLoggedOut]);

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

  const collect = async (b: OwnerBooking, method: Method | null) => {
    const ask = method
      ? `${b.code} · ${b.name}\n\nMark ${formatINR(b.due)} as paid by ${methodLabel(method)}?`
      : `${b.code} · ${b.name}\n\nUndo? ${formatINR(b.total - b.paid)} will show as due again.`;
    if (!window.confirm(ask)) return;
    setBusy(b.id);
    setFailed((f) => {
      const rest = { ...f };
      delete rest[b.id];
      return rest;
    });
    try {
      const updated = await post<OwnerBooking>("/api/owner/collect", { key, bookingId: b.id, method });
      setList((l) => l?.map((x) => (x.id === updated.id ? updated : x)) ?? l);
    } catch (e) {
      if (e instanceof OwnerApiError && e.code === "unauthorized") return onLoggedOut();
      setFailed((f) => ({ ...f, [b.id]: e instanceof Error ? e.message : "Failed." }));
    } finally {
      setBusy(null);
    }
  };

  const search = q.trim().toLowerCase().replace(/\s+/g, "");
  const shown = useMemo(() => {
    if (!list) return [];
    if (search)
      return list.filter((b) =>
        [b.code, b.phone, b.name, b.email, b.players].some((x) => x.toLowerCase().replace(/\s+/g, "").includes(search)),
      );
    if (tab === "today") return list.filter((b) => b.date === today);
    if (tab === "upcoming") return list.filter((b) => b.date > today);
    return list.filter((b) => b.date < today).reverse();
  }, [list, search, tab, today]);

  const todays = list?.filter((b) => b.date === today && b.status === "confirmed") ?? [];
  const dueToday = todays.reduce((sum, b) => sum + b.due, 0);
  const counts: Record<Tab, number> = {
    today: todays.length,
    upcoming: list?.filter((b) => b.date > today && b.status === "confirmed").length ?? 0,
    past: list?.filter((b) => b.date < today).length ?? 0,
  };

  // group by day (upcoming / past / search span several days)
  const days: { date: string; items: OwnerBooking[] }[] = [];
  for (const b of shown) {
    const last = days.at(-1);
    if (last?.date === b.date) last.items.push(b);
    else days.push({ date: b.date, items: [b] });
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow text-red">Trix Arena · owner</span>
          <h1 className="font-display mt-1 text-4xl leading-none font-extrabold uppercase sm:text-5xl">Bookings</h1>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => void load()}
            disabled={refreshing}
            className="eyebrow border border-steel px-4 py-2.5 text-bone hover:border-bone/60 disabled:opacity-60"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
          {updatedAt && (
            <span className="data text-[0.7rem] text-mute" aria-live="polite">
              Updated{" "}
              {updatedAt.toLocaleTimeString("en-IN", {
                timeZone: "Asia/Kolkata",
                hour: "numeric",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          )}
        </div>
      </header>

      {error && <p className="border border-red/40 bg-red/10 p-3 text-sm text-bone">{error}</p>}

      {list && (
        <div className="grid grid-cols-2 gap-2">
          <div className="border border-steel bg-ink-2 p-4">
            <p className="eyebrow text-mute">Today</p>
            <p className="data mt-1 text-2xl text-bone">
              {todays.length} {todays.length === 1 ? "booking" : "bookings"}
            </p>
          </div>
          <div className={`border p-4 ${dueToday ? "border-red/60 bg-red/10" : "border-steel bg-ink-2"}`}>
            <p className="eyebrow text-mute">Due at counter today</p>
            <p className={`data mt-1 text-2xl ${dueToday ? "text-red" : "text-bone"}`}>{formatINR(dueToday)}</p>
          </div>
        </div>
      )}

      <label className="flex flex-col gap-2">
        <span className="eyebrow text-mute">Find by booking code, phone or name</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="TRX-4K7P · 98765… · Rahul"
          className="border border-steel bg-ink-2 px-3.5 py-3 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none"
        />
      </label>

      {!search && (
        <div role="tablist" aria-label="Which bookings" className="grid grid-cols-3 border border-steel">
          {(["today", "upcoming", "past"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`eyebrow py-3 ${tab === t ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
            >
              {t === "today" ? "Today" : t === "upcoming" ? "Upcoming" : "Past"}{" "}
              <span className="data">({counts[t]})</span>
            </button>
          ))}
        </div>
      )}

      {!list ? (
        <p className="text-mute">Loading…</p>
      ) : !shown.length ? (
        <p className="border border-steel/50 p-4 text-sm text-mute">
          {search
            ? "No booking matches that."
            : tab === "today"
              ? "No bookings today."
              : tab === "upcoming"
                ? "No upcoming bookings."
                : "No bookings in the last 60 days."}
        </p>
      ) : (
        days.map((g) => (
          <section key={g.date} className="flex flex-col gap-3">
            {(search || tab !== "today") && (
              <h2 className="eyebrow text-bone">
                {g.date === today ? "Today · " : ""}
                {dateLabel(g.date).long}
              </h2>
            )}
            {g.items.map((b) => (
              <Card key={b.id} b={b} busy={busy === b.id} error={failed[b.id]} onCollect={(m) => void collect(b, m)} />
            ))}
          </section>
        ))
      )}

      <footer className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-steel/60 pt-5">
        <button
          type="button"
          onClick={onChangePassword}
          className="text-sm text-mute underline underline-offset-4 hover:text-bone"
        >
          Change password
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="text-sm text-mute underline underline-offset-4 hover:text-bone"
        >
          Log out
        </button>
      </footer>
    </div>
  );
}

function Badge({ b }: { b: OwnerBooking }) {
  const [label, tone] =
    b.status === "cancelled"
      ? ["Cancelled", "border-steel text-mute"]
      : b.status === "conflict"
        ? ["Refunded · paid late", "border-steel text-mute"]
        : b.due > 0
          ? [`Due ${formatINR(b.due)}`, "border-red/70 bg-red/10 text-red"]
          : ["Paid in full", "border-[#25d366]/60 text-[#25d366]"];
  return <span className={`eyebrow inline-block border px-2 py-1 text-[0.65rem] ${tone}`}>{label}</span>;
}

function Card({
  b,
  busy,
  error,
  onCollect,
}: {
  b: OwnerBooking;
  busy: boolean;
  error?: string;
  onCollect: (method: Method | null) => void;
}) {
  const advance = b.total > b.paid;
  const live = b.status === "confirmed";
  return (
    <article
      className={`flex flex-col gap-4 border bg-ink-2 p-4 sm:p-5 ${live ? "border-steel" : "border-steel/50 opacity-70"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="data text-2xl text-bone">
            {timeLabel(b.start)} <span className="text-base text-mute">· {b.code}</span>
          </p>
          <p className="mt-1 text-sm text-bone">
            {b.packageName} · {b.players}
          </p>
        </div>
        <Badge b={b} />
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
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
        <dt className="eyebrow text-mute">Email</dt>
        <dd className="break-all text-bone">{b.email}</dd>
        <dt className="eyebrow text-mute">Price</dt>
        <dd className="data text-bone">{formatINR(b.total)}</dd>
        <dt className="eyebrow text-mute">Online</dt>
        <dd className="data text-bone">
          {formatINR(b.paid)} {advance ? "advance" : "(full)"}{" "}
          {b.paymentId && <span className="text-xs text-mute">{b.paymentId}</span>}
        </dd>
        {advance && live && (
          <>
            <dt className="eyebrow text-mute">Counter</dt>
            <dd className="data text-bone">
              {b.balanceCollectedAt ? (
                <>
                  {formatINR(b.total - b.paid)} paid · {methodLabel(b.balanceMethod)} · {clock(b.balanceCollectedAt)}
                </>
              ) : (
                <span className="text-red">{formatINR(b.due)} due</span>
              )}
            </dd>
          </>
        )}
        {b.refundId && (
          <>
            <dt className="eyebrow text-mute">Refund</dt>
            <dd className="data text-xs text-mute">{b.refundId}</dd>
          </>
        )}
        <dt className="eyebrow text-mute">Booked</dt>
        <dd className="text-mute">{clock(b.createdAt)}</dd>
      </dl>

      {error && <p className="border border-red/40 bg-red/10 p-3 text-sm text-bone">{error}</p>}

      {live && b.due > 0 && (
        <div>
          <p className="eyebrow mb-2 text-mute">Got {formatINR(b.due)}? Paid by (online = UPI / QR / card):</p>
          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={busy}
                onClick={() => onCollect(m.id)}
                className="h-12 bg-[#25d366] font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
              >
                {busy ? "…" : m.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {live && advance && b.balanceCollectedAt && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onCollect(null)}
          className="self-start text-xs text-mute underline underline-offset-4 hover:text-bone disabled:opacity-50"
        >
          Undo (mark as due again)
        </button>
      )}
    </article>
  );
}

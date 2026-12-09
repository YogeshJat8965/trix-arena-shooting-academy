"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { WhatsAppIcon } from "@/components/ui/icons";
import { formatINR } from "@/content/packages";
import { formatPhone } from "@/lib/booking/schema";
import { useLiveRefresh } from "@/lib/live-refresh";
import { dateLabel, istNow, timeLabel } from "@/lib/booking/slots";
import type { OwnerBooking } from "@/server/booking/service";
import { ActivityPanel, MyDay } from "./ActivityPanel";
import { CancelDialog } from "./CancelDialog";
import { useConfirm } from "./Modal";
import { DeskEntry } from "./DeskEntry";
import type { Me } from "./OwnerGate";
import { StaffPanel } from "./StaffPanel";
import { OwnerApiError, ownerPost as post } from "./ownerApi";

type Method = NonNullable<OwnerBooking["balanceMethod"]>;
type Tab = "today" | "upcoming" | "past";

const METHODS: { id: Method; label: string }[] = [
  { id: "cash", label: "Cash" },
  { id: "online", label: "Online" },
];
const methodLabel = (m: string | null) =>
  m === "razorpay" ? "Online" : (METHODS.find((x) => x.id === m)?.label ?? "");
const clock = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const wa = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
/** "Online", "Cash", "Online + Cash": every way money came in for this booking. */
const paymentModes = (b: OwnerBooking) =>
  [...new Set([b.paid > 0 ? methodLabel(b.paidVia) : "", b.balanceCollectedAt ? methodLabel(b.balanceMethod) : ""])]
    .filter(Boolean)
    .join(" + ");

/**
 * The owner's desk (/owner/<key>), straight from the database, as a table (like a sheet):
 * one row per booking with every detail, totals at the bottom, and the payment mode in the
 * last column (Cash / Online buttons while something is due). "New booking" adds one by
 * hand. Refreshes itself every 30 seconds while on screen (not in a hidden tab) and when you come back to it. Shown
 * only when logged in (OwnerGate); a lapsed session sends it back to the login.
 */
export function OwnerDesk({
  me,
  onLoggedOut,
  onChangePassword,
  onLogout,
}: {
  me: Me;
  onLoggedOut: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
}) {
  const { key } = useParams<{ key: string }>();
  const isOwner = me.kind === "owner";
  const [view, setView] = useState<"bookings" | "activity" | "staff">("bookings");
  const [tick, setTick] = useState(0); // bumps after money changes hands (refreshes "your day")
  const [list, setList] = useState<OwnerBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("today");
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<OwnerBooking | null>(null);
  const [cancelling, setCancelling] = useState<OwnerBooking | null>(null);
  const [cancelled, setCancelled] = useState<OwnerBooking | null>(null);
  /** Goes up when lanes change on this page (a cancellation): the new-booking form re-reads them. */
  const [lanesChanged, setLanesChanged] = useState(0);
  const [confirm, confirmDialog] = useConfirm();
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
  }, [load]);
  // every 30 seconds while the page is on screen, and at once when you come back to it
  useLiveRefresh(() => void load(), 30_000);

  const collect = async (b: OwnerBooking, method: Method | null) => {
    const details = (
      <>
        <p className="data text-bone">{b.code}</p>
        <p className="mt-1 font-medium text-bone">{b.name}</p>
        <p className="text-mute">
          {dateLabel(b.date).short}, {timeLabel(b.start)}–{timeLabel(b.end)}
          {b.lanes > 1 ? ` · ${b.lanes} lanes` : ""} · {b.packageName}
        </p>
      </>
    );
    const ok = method
      ? await confirm({
          eyebrow: "Payment at the counter",
          title: `${formatINR(b.due)} paid by ${methodLabel(method).toLowerCase()}?`,
          details,
          body:
            method === "cash"
              ? "Take the cash first. The due goes to ₹0 and the calendar's DUE tag goes away."
              : "Check the money has come in (UPI / QR / card) first. The due goes to ₹0 and the calendar's DUE tag goes away.",
          confirmLabel: `Yes, paid by ${methodLabel(method).toLowerCase()}`,
          cancelLabel: "Not yet",
        })
      : await confirm({
          eyebrow: "Undo payment",
          title: "Undo this payment?",
          details,
          body: `${formatINR(b.total - b.paid)} will show as due again, and the calendar gets its DUE tag back.`,
          confirmLabel: "Undo payment",
          cancelLabel: "Keep it",
          danger: true,
        });
    if (!ok) return;
    setBusy(b.id);
    setFailed((f) => {
      const rest = { ...f };
      delete rest[b.id];
      return rest;
    });
    try {
      const updated = await post<OwnerBooking>("/api/owner/collect", { key, bookingId: b.id, method });
      setList((l) => l?.map((x) => (x.id === updated.id ? updated : x)) ?? l);
      setTick((t) => t + 1);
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
        [b.code, b.phone, b.name, b.email, b.players, b.note ?? ""].some((x) =>
          x.toLowerCase().replace(/\s+/g, "").includes(search),
        ),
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
  const live = shown.filter((b) => b.status === "confirmed");
  const sum = (f: (b: OwnerBooking) => number) => live.reduce((s, b) => s + f(b), 0);

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow text-red">Trix Arena · {isOwner ? "owner" : "reception"}</span>
          <h1 className="font-display mt-1 text-4xl leading-none font-extrabold uppercase sm:text-5xl">
            {view === "activity" ? "Activity" : view === "staff" ? "Staff" : "Bookings"}
          </h1>
          <p className="mt-2 text-sm text-mute">
            Logged in as <span className="text-bone">{me.name}</span>
            {isOwner ? "" : " (reception)"}
          </p>
        </div>
        <div className={`flex flex-wrap items-start gap-2 ${view === "bookings" ? "" : "hidden"}`}>
          <button
            type="button"
            onClick={() => {
              setAdding((a) => !a);
              setAdded(null);
              setCancelled(null);
            }}
            className="eyebrow bg-bone px-4 py-2.5 text-ink"
          >
            {adding ? "Close form" : "+ New booking"}
          </button>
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
        </div>
      </header>

      {isOwner && (
        <nav aria-label="Owner sections" className="grid grid-cols-3 border border-steel sm:w-[420px]">
          {(["bookings", "activity", "staff"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-current={view === v ? "page" : undefined}
              onClick={() => {
                setView(v);
                if (v === "bookings") void load(); // fresh numbers after looking at activity / staff
              }}
              className={`eyebrow py-3 ${view === v ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
            >
              {v === "bookings" ? "Bookings" : v === "activity" ? "Activity" : "Staff"}
            </button>
          ))}
        </nav>
      )}

      {view === "activity" && <ActivityPanel ownerKey={key} onLoggedOut={onLoggedOut} />}
      {view === "staff" && <StaffPanel ownerKey={key} onLoggedOut={onLoggedOut} />}

      <div className={`flex flex-col gap-6 ${view === "bookings" ? "" : "hidden"}`}>
        {adding && (
          <DeskEntry
            ownerKey={key}
            lockPrice={!isOwner}
            onLoggedOut={onLoggedOut}
            lanesChanged={lanesChanged}
            onCancel={() => setAdding(false)}
            onDone={(b) => {
              setAdding(false);
              setAdded(b);
              setCancelled(null);
              setTab(b.date === today ? "today" : "upcoming");
              setQ("");
              setTick((t) => t + 1);
              void load();
            }}
          />
        )}
        {added && (
          <p role="status" className="border border-[#25d366]/50 bg-[#25d366]/10 p-3 text-sm text-bone">
            Added <span className="data">{added.code}</span>: {added.name}, {dateLabel(added.date).short},{" "}
            {timeLabel(added.start)}–{timeLabel(added.end)}
            {added.lanes > 1 ? `, ${added.lanes} lanes` : ""}. It&apos;s in the calendar, takes{" "}
            {added.lanes > 1 ? "those lanes" : "the lane"} on the website, and the confirmation is on its way to{" "}
            {added.email}.
          </p>
        )}
        {cancelled && (
          <p role="status" className="border border-red/50 bg-red/10 p-3 text-sm text-bone">
            Cancelled <span className="data">{cancelled.code}</span>: {cancelled.name},{" "}
            {dateLabel(cancelled.date).short}, {timeLabel(cancelled.start)}–{timeLabel(cancelled.end)}.{" "}
            {cancelled.lanes > 1 ? "The lanes are" : "The lane is"} free again on the website.
          </p>
        )}

        {error && <p className="border border-red/40 bg-red/10 p-3 text-sm text-bone">{error}</p>}

        {list && (
          <div className={`grid grid-cols-2 gap-2 ${isOwner ? "sm:max-w-xl" : "sm:max-w-3xl sm:grid-cols-3"}`}>
            <div className="border border-steel bg-ink-2 p-4">
              <p className="eyebrow text-mute">Bookings today</p>
              <p className="data mt-1 text-2xl text-bone">{todays.length}</p>
            </div>
            <div className={`border p-4 ${dueToday ? "border-red/60 bg-red/10" : "border-steel bg-ink-2"}`}>
              <p className="eyebrow text-mute">Due at counter today</p>
              <p className={`data mt-1 text-2xl ${dueToday ? "text-red" : "text-bone"}`}>{formatINR(dueToday)}</p>
            </div>
            {!isOwner && <MyDay ownerKey={key} tick={tick} onLoggedOut={onLoggedOut} />}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-2">
            <span className="eyebrow text-mute">Find by booking code, phone, name or note</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="TRX-4K7P · 98765… · Rahul · franchise"
              className="border border-steel bg-ink-2 px-3.5 py-3 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none"
            />
          </label>
          {!search && (
            <div
              role="tablist"
              aria-label="Which bookings"
              className="grid grid-cols-3 border border-steel sm:w-[420px]"
            >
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
        </div>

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
                  : `No bookings in the last ${isOwner ? 60 : 7} days.`}
          </p>
        ) : (
          <BookingsTable
            rows={shown}
            busy={busy}
            failed={failed}
            onCollect={(b, m) => void collect(b, m)}
            onCancel={setCancelling}
            totals={
              isOwner
                ? {
                    count: live.length,
                    total: sum((b) => b.total),
                    paid: sum((b) => b.paid),
                    counter: sum((b) => (b.balanceCollectedAt ? b.total - b.paid : 0)),
                    due: sum((b) => b.due),
                  }
                : undefined
            }
          />
        )}
      </div>

      {confirmDialog}
      {cancelling && (
        <CancelDialog
          booking={cancelling}
          ownerKey={key}
          onLoggedOut={onLoggedOut}
          onClose={() => setCancelling(null)}
          onCancelled={(b) => {
            setCancelling(null);
            setCancelled(b);
            setAdded(null);
            setList((l) => l?.map((x) => (x.id === b.id ? b : x)) ?? l);
            setLanesChanged((n) => n + 1);
            void load();
          }}
        />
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

const th =
  "border-b border-steel bg-ink-3 px-2.5 py-2.5 text-left font-sans text-[0.66rem] font-semibold tracking-[0.1em] text-mute uppercase";
/** Cells wrap (so the whole sheet fits a laptop screen); numbers, times and codes don't. */
const td = "border-b border-steel/60 px-2.5 py-2.5 align-top";
const nw = "whitespace-nowrap";
/** Sr. No and Name stay put while the table scrolls sideways (phones). */
const stick1 = "sticky left-0 z-10";
const stick2 = "sticky left-12 z-10";

const STATUS: Record<OwnerBooking["status"], [string, string]> = {
  confirmed: ["Confirmed", "text-bone"],
  cancelled: ["Cancelled", "text-mute"],
  conflict: ["Refunded (late)", "text-mute"],
};

function BookingsTable({
  rows,
  busy,
  failed,
  onCollect,
  onCancel,
  totals,
}: {
  rows: OwnerBooking[];
  busy: string | null;
  failed: Record<string, string>;
  onCollect: (b: OwnerBooking, method: Method | null) => void;
  /** Owner only (rows with canCancel): opens the warning + password dialog. */
  onCancel: (b: OwnerBooking) => void;
  /** Owner only: the sums row. */
  totals?: { count: number; total: number; paid: number; counter: number; due: number };
}) {
  return (
    <div className="overflow-x-auto border border-steel">
      <table className="w-full border-collapse text-[0.82rem] leading-snug">
        <thead>
          <tr>
            <th className={`${th} ${stick1} w-12`}>Sr.</th>
            <th className={`${th} ${stick2}`}>Name</th>
            <th className={th}>Mobile</th>
            <th className={th}>Email</th>
            <th className={th}>When</th>
            <th className={th}>Package · players</th>
            <th className={th}>Code · booked on</th>
            <th className={th}>Booked via</th>
            <th className={`${th} text-right`}>Price</th>
            <th className={`${th} text-right`}>Paid at booking</th>
            <th className={`${th} text-right`}>Paid at counter</th>
            <th className={`${th} text-right`}>Due</th>
            <th className={th}>Status</th>
            <th className={th}>Payment</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b, i) => {
            const live = b.status === "confirmed";
            const counterPaid = b.balanceCollectedAt ? b.total - b.paid : 0;
            const zebra = i % 2 ? "bg-ink-2" : "bg-ink";
            const [statusLabel, statusTone] = STATUS[b.status];
            return (
              <tr key={b.id} className={`${zebra} ${live ? "" : "opacity-60"}`}>
                <td className={`${td} ${stick1} ${zebra} ${nw} data text-mute`}>{i + 1}</td>
                <td
                  className={`${td} ${stick2} ${zebra} max-w-[150px] min-w-[100px] font-medium break-words text-bone`}
                >
                  {b.name}
                </td>
                <td className={`${td} ${nw}`}>
                  {b.phone ? (
                    <span className="inline-flex items-center gap-2">
                      <a href={`tel:+91${b.phone}`} className="data text-bone underline-offset-4 hover:underline">
                        {formatPhone(b.phone)}
                      </a>
                      <a
                        href={wa(
                          b.phone,
                          `Hi ${b.name.split(" ")[0]}, this is Trix Arena about your booking ${b.code}.`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${b.name}`}
                        className="text-mute hover:text-[#25d366]"
                      >
                        <WhatsAppIcon className="size-4" />
                      </a>
                    </span>
                  ) : (
                    <span className="text-mute">—</span>
                  )}
                </td>
                <td className={`${td} max-w-[170px] break-all text-bone`}>
                  {b.email || <span className="text-mute">—</span>}
                </td>
                <td className={`${td} ${nw} text-bone`}>
                  {dateLabel(b.date).short}
                  <span className="data block">
                    {timeLabel(b.start)}
                    {b.hours > 1 && `–${timeLabel(b.end)}`}
                  </span>
                </td>
                <td className={`${td} max-w-[170px] min-w-[110px] text-bone`}>
                  {b.packageName}
                  {b.group && <span className="font-semibold text-blue"> · {b.people} people</span>}
                  {b.lanes > 1 && <span className="font-semibold text-blue"> · {b.lanes} lanes</span>}
                  {b.players !== b.name && <span className="text-mute"> · {b.players}</span>}
                </td>
                <td className={`${td} ${nw} data text-bone`}>
                  {b.code}
                  <span className="block font-sans text-xs text-mute">{clock(b.createdAt)}</span>
                </td>
                <td className={`${td} max-w-[160px]`}>
                  <span className={b.source === "desk" ? "text-blue" : "text-bone"}>
                    {b.source === "desk" ? "Desk" : "Website"}
                  </span>
                  {b.createdBy && <span className="block text-xs text-mute">by {b.createdBy}</span>}
                  {b.note && <span className="block text-xs break-words text-mute">{b.note}</span>}
                </td>
                <td className={`${td} ${nw} data text-right text-bone`}>{formatINR(b.total)}</td>
                <td className={`${td} data max-w-[150px] text-right text-bone`}>
                  {b.paid > 0 ? (
                    <>
                      {formatINR(b.paid)}
                      <span className="block text-xs break-all text-mute">
                        {methodLabel(b.paidVia)}
                        {b.paymentId ? ` · ${b.paymentId}` : ""}
                      </span>
                    </>
                  ) : (
                    <span className="text-mute">—</span>
                  )}
                </td>
                <td className={`${td} ${nw} data text-right text-bone`}>
                  {counterPaid > 0 ? (
                    <>
                      {formatINR(counterPaid)}
                      <span className="block text-xs text-mute">
                        {methodLabel(b.balanceMethod)}
                        {b.balanceCollectedBy ? ` · ${b.balanceCollectedBy}` : ""}
                      </span>
                      <span className="block text-xs text-mute">{clock(b.balanceCollectedAt!)}</span>
                    </>
                  ) : (
                    <span className="text-mute">—</span>
                  )}
                </td>
                <td className={`${td} ${nw} data text-right ${b.due > 0 ? "font-semibold text-red" : "text-mute"}`}>
                  {b.due > 0 ? formatINR(b.due) : "—"}
                </td>
                <td className={`${td} ${nw} ${statusTone}`}>
                  {statusLabel}
                  {b.status === "cancelled" && (
                    <span className="block text-xs text-mute">
                      {b.cancelledBy
                        ? `by ${b.cancelledBy}${b.cancelledAt ? ` · ${clock(b.cancelledAt)}` : ""}`
                        : "from the calendar"}
                    </span>
                  )}
                  {b.refundId && <span className="block text-xs text-mute">{b.refundId}</span>}
                  {b.canCancel && (
                    <button
                      type="button"
                      onClick={() => onCancel(b)}
                      className="mt-1 block text-xs text-red underline underline-offset-4 hover:text-bone"
                    >
                      Cancel booking
                    </button>
                  )}
                </td>
                <td className={`${td} ${nw}`}>
                  {live && b.due > 0 ? (
                    <div className="flex gap-1.5">
                      {METHODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={busy === b.id}
                          onClick={() => onCollect(b, m.id)}
                          className="bg-[#25d366] px-3 py-1.5 font-sans text-xs font-semibold tracking-[0.06em] text-ink uppercase disabled:opacity-50"
                        >
                          {busy === b.id ? "…" : m.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className={paymentModes(b) ? "font-semibold text-[#25d366]" : "text-mute"}>
                      {paymentModes(b) || "—"}
                    </span>
                  )}
                  {b.canUndo && (
                    <button
                      type="button"
                      disabled={busy === b.id}
                      onClick={() => onCollect(b, null)}
                      className="mt-1 block text-xs text-mute underline underline-offset-4 hover:text-bone disabled:opacity-50"
                    >
                      Undo
                    </button>
                  )}
                  {failed[b.id] && <span className="mt-1 block text-xs text-red">{failed[b.id]}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
        {totals && (
          <tfoot>
            <tr className="bg-ink-3 font-semibold">
              <td className={`${td} ${stick1} bg-ink-3`} />
              <td className={`${td} ${stick2} bg-ink-3 text-bone`}>Total ({totals.count})</td>
              <td className={td} colSpan={6} />
              <td className={`${td} ${nw} data text-right text-bone`}>{formatINR(totals.total)}</td>
              <td className={`${td} ${nw} data text-right text-bone`}>{formatINR(totals.paid)}</td>
              <td className={`${td} ${nw} data text-right text-bone`}>{formatINR(totals.counter)}</td>
              <td className={`${td} ${nw} data text-right ${totals.due ? "text-red" : "text-mute"}`}>
                {totals.due ? formatINR(totals.due) : "—"}
              </td>
              <td className={td} colSpan={2}>
                <span className="text-xs font-normal text-mute">Cancelled / refunded rows not counted</span>
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

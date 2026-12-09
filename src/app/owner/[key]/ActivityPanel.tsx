"use client";

import { useCallback, useEffect, useState } from "react";
import { formatINR } from "@/content/packages";
import { useLiveRefresh } from "@/lib/live-refresh";
import type { ActivityEntry, ActivitySummary } from "@/server/activity";
import type { StaffMember } from "@/server/owner-auth";
import { OwnerApiError, ownerPost } from "./ownerApi";

type Report = { entries: ActivityEntry[]; summary: ActivitySummary[] };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const how = (m: string | null) => (m === "cash" ? "Cash" : m === "online" ? "Online" : "");

/** One line of the log, in words. */
function describe(e: ActivityEntry) {
  const money = e.amount ? `${formatINR(e.amount)}${e.method ? ` ${how(e.method).toLowerCase()}` : ""}` : "";
  switch (e.action) {
    case "collect":
      return `Took ${money} at the counter`;
    case "undo":
      return `Undid ${money} (marked as due again)`;
    case "desk_booking":
      return `Added a booking${e.amount ? `, ${money} paid now` : ", nothing paid yet"}`;
    case "cancel":
      return `Cancelled a booking${e.amount ? ` (${formatINR(e.amount)} had been paid: refund by hand if needed)` : ""}`;
    case "login":
      return e.detail === "joined" ? "Set their password (joined)" : "Logged in";
    case "staff_added":
      return `Added receptionist ${e.detail ?? ""}`;
    case "staff_invite":
      return `Sent a new invite link to ${e.detail ?? ""}`;
    case "staff_removed":
      return `Removed ${e.detail ?? ""}`;
  }
}

/**
 * The owner's Activity tab: for today / 7 days / 30 days, how much each person took (cash
 * and online, net of undos), how many desk bookings they added, how many undos, and the
 * full log. Filter to one person.
 */
export function ActivityPanel({ ownerKey, onLoggedOut }: { ownerKey: string; onLoggedOut: () => void }) {
  const [days, setDays] = useState<1 | 7 | 30>(1);
  const [actor, setActor] = useState("");
  const [people, setPeople] = useState<StaffMember[]>([]);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      ownerPost<Report>("/api/owner/activity", { key: ownerKey, days, actor }).then(
        (r) => {
          setData(r);
          setError(null);
        },
        (e: OwnerApiError) => (e.code === "unauthorized" ? onLoggedOut() : setError(e.message)),
      ),
    [ownerKey, days, actor, onLoggedOut],
  );

  useEffect(() => {
    void load();
  }, [load]);
  useLiveRefresh(() => void load(), 60_000);

  useEffect(() => {
    ownerPost<StaffMember[]>("/api/owner/staff", { key: ownerKey, action: "list" }).then(setPeople, () => undefined);
  }, [ownerKey]);

  const cash = data?.summary.reduce((s, x) => s + x.cash, 0) ?? 0;
  const online = data?.summary.reduce((s, x) => s + x.online, 0) ?? 0;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div role="tablist" aria-label="Period" className="grid grid-cols-3 border border-steel sm:w-[360px]">
          {(
            [
              [1, "Today"],
              [7, "7 days"],
              [30, "30 days"],
            ] as const
          ).map(([d, label]) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={days === d}
              onClick={() => setDays(d)}
              className={`eyebrow py-3 ${days === d ? "bg-bone text-ink" : "text-mute hover:text-bone"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-2 sm:w-64">
          <span className="eyebrow text-mute">Person</span>
          <select
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            className="border border-steel bg-ink-2 px-3 py-2.5 text-bone focus:border-blue focus:outline-none"
          >
            <option value="">Everyone</option>
            <option value="owner">Owner</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.status === "removed" ? " (removed)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="border border-red/40 bg-red/10 p-3 text-sm text-bone">{error}</p>}

      {!data ? (
        <p className="text-mute">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:max-w-xl">
            <div className="border border-steel bg-ink-2 p-4">
              <p className="eyebrow text-mute">Cash taken</p>
              <p className="data mt-1 text-2xl text-bone">{formatINR(cash)}</p>
            </div>
            <div className="border border-steel bg-ink-2 p-4">
              <p className="eyebrow text-mute">Online taken</p>
              <p className="data mt-1 text-2xl text-bone">{formatINR(online)}</p>
            </div>
          </div>

          {data.summary.length > 0 && (
            <div className="overflow-x-auto border border-steel">
              <table className="w-full border-collapse text-[0.82rem]">
                <thead>
                  <tr className="bg-ink-3 text-left">
                    {["Person", "Cash", "Online", "Total", "Desk bookings", "Undos", "Last active"].map((h, i) => (
                      <th
                        key={h}
                        className={`border-b border-steel px-3 py-2.5 font-sans text-[0.66rem] font-semibold tracking-[0.1em] text-mute uppercase ${i > 0 && i < 6 ? "text-right" : ""}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.summary.map((s, i) => (
                    <tr key={s.actorId} className={i % 2 ? "bg-ink-2" : "bg-ink"}>
                      <td className="border-b border-steel/60 px-3 py-2.5 font-medium text-bone">{s.name}</td>
                      <td className="data border-b border-steel/60 px-3 py-2.5 text-right text-bone">
                        {formatINR(s.cash)}
                      </td>
                      <td className="data border-b border-steel/60 px-3 py-2.5 text-right text-bone">
                        {formatINR(s.online)}
                      </td>
                      <td className="data border-b border-steel/60 px-3 py-2.5 text-right font-semibold text-bone">
                        {formatINR(s.cash + s.online)}
                      </td>
                      <td className="data border-b border-steel/60 px-3 py-2.5 text-right text-bone">
                        {s.bookingsAdded}
                      </td>
                      <td
                        className={`data border-b border-steel/60 px-3 py-2.5 text-right ${s.undos ? "text-red" : "text-mute"}`}
                      >
                        {s.undos}
                      </td>
                      <td className="border-b border-steel/60 px-3 py-2.5 text-xs whitespace-nowrap text-mute">
                        {s.lastAt ? when(s.lastAt) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h2 className="eyebrow text-bone">Log</h2>
            {data.entries.length === 0 ? (
              <p className="border border-steel/50 p-4 text-sm text-mute">Nothing in this period.</p>
            ) : (
              <ol className="flex flex-col border border-steel">
                {data.entries.map((e, i) => (
                  <li
                    key={`${e.at}-${i}`}
                    className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 px-3 py-2.5 text-sm sm:grid-cols-[130px_120px_1fr_auto] ${i % 2 ? "bg-ink-2" : "bg-ink"}`}
                  >
                    <span className="data text-xs whitespace-nowrap text-mute sm:text-sm">{when(e.at)}</span>
                    <span className="font-medium text-bone">{e.actorName}</span>
                    <span
                      className={`col-span-2 sm:col-span-1 ${e.action === "undo" || e.action === "cancel" ? "text-red" : e.action === "collect" || e.action === "desk_booking" ? "text-bone" : "text-mute"}`}
                    >
                      {describe(e)}
                      {(e.action === "desk_booking" || e.action === "cancel") && e.detail && (
                        <span className="block text-xs text-mute">{e.detail}</span>
                      )}
                    </span>
                    <span className="data col-span-2 text-xs text-mute sm:col-span-1 sm:text-sm">
                      {e.bookingCode ?? ""}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** A receptionist's own day: what they've taken, by cash and online (for the drawer). */
export function MyDay({ ownerKey, tick, onLoggedOut }: { ownerKey: string; tick: number; onLoggedOut: () => void }) {
  const [mine, setMine] = useState<ActivitySummary | null>(null);
  useEffect(() => {
    let live = true;
    ownerPost<Report>("/api/owner/activity", { key: ownerKey, days: 1 }).then(
      (r) => live && setMine(r.summary[0] ?? null),
      (e: OwnerApiError) => e.code === "unauthorized" && onLoggedOut(),
    );
    return () => {
      live = false;
    };
  }, [ownerKey, tick, onLoggedOut]);
  return (
    <div className="col-span-2 border border-blue/40 bg-ink-2 p-4 sm:col-span-1">
      <p className="eyebrow text-mute">You took today</p>
      <p className="data mt-1 text-2xl text-bone">{formatINR((mine?.cash ?? 0) + (mine?.online ?? 0))}</p>
      <p className="data mt-1 text-xs text-mute">
        Cash {formatINR(mine?.cash ?? 0)} · Online {formatINR(mine?.online ?? 0)}
      </p>
    </div>
  );
}

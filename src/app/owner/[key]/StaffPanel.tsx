"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WhatsAppIcon } from "@/components/ui/icons";
import type { StaffMember } from "@/server/owner-auth";
import { useConfirm } from "./Modal";
import { OwnerApiError, ownerPost } from "./ownerApi";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

const BADGE: Record<StaffMember["status"], [string, string]> = {
  invited: ["Invite sent", "border-blue/50 text-blue"],
  active: ["Active", "border-[#25d366]/60 text-[#25d366]"],
  removed: ["Removed", "border-steel text-mute"],
};

/**
 * The owner's Staff tab: add a receptionist (they get a 24-hour invite link to set their
 * own password), send a new link (forgot password; logs them out), or remove them
 * (logged out everywhere at once).
 */
export function StaffPanel({ ownerKey, onLoggedOut }: { ownerKey: string; onLoggedOut: () => void }) {
  const [list, setList] = useState<StaffMember[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ name: string; link: string } | null>(null);
  /** done: copied · select: the browser wouldn't copy, so the link is selected for a manual copy */
  const [copied, setCopied] = useState<"no" | "done" | "select">("no");
  const linkBox = useRef<HTMLInputElement>(null);
  const [confirm, confirmDialog] = useConfirm();

  const fail = useCallback(
    (e: unknown) =>
      e instanceof OwnerApiError && e.code === "unauthorized" ? onLoggedOut() : setError((e as Error).message),
    [onLoggedOut],
  );
  const load = useCallback(
    () => ownerPost<StaffMember[]>("/api/owner/staff", { key: ownerKey, action: "list" }).then(setList, fail),
    [ownerKey, fail],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const call = async (what: string, body: Record<string, unknown>) => {
    setBusy(what);
    setError(null);
    try {
      return await ownerPost<{ member: StaffMember; link: string } & StaffMember>("/api/owner/staff", {
        key: ownerKey,
        ...body,
      });
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await call("add", { action: "add", name });
    if (!r) return;
    setInvite({ name: r.member.name, link: r.link });
    setCopied("no");
    setName("");
    void load();
  };
  const newLink = async (m: StaffMember) => {
    const ok = await confirm({
      eyebrow: "Staff",
      title: `New invite link for ${m.name}?`,
      body: "For a forgotten password, or a lost link. Their old link and every device they're logged in on stop working; they set a new password from the new link.",
      confirmLabel: "Make new link",
    });
    if (!ok) return;
    const r = await call(m.id, { action: "invite", id: m.id });
    if (!r) return;
    setInvite({ name: r.member.name, link: r.link });
    setCopied("no");
    void load();
  };
  const remove = async (m: StaffMember) => {
    const ok = await confirm({
      eyebrow: "Staff",
      title: `Remove ${m.name}?`,
      body: "They're logged out on every device at once and can't log in again. What they did stays in Activity, under their name.",
      confirmLabel: `Remove ${m.name}`,
      cancelLabel: "Keep",
      danger: true,
    });
    if (!ok) return;
    if (await call(m.id, { action: "remove", id: m.id })) void load();
  };
  const copy = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopied("done");
    } catch {
      // no clipboard access (older browser, or not https): select the link, try the old way
      const el = linkBox.current;
      el?.focus();
      el?.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      setCopied(ok ? "done" : "select");
    }
  };

  return (
    <section className="flex flex-col gap-6">
      {confirmDialog}
      <form
        onSubmit={add}
        noValidate
        className="flex flex-col gap-3 border border-steel bg-ink-2 p-4 sm:flex-row sm:items-end"
      >
        <label className="flex flex-1 flex-col gap-2">
          <span className="eyebrow text-mute">Add a receptionist</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Their name, e.g. Ramesh"
            maxLength={40}
            className="border border-steel bg-ink px-3.5 py-3 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={busy === "add" || name.trim().length < 2}
          className="h-12 bg-bone px-5 font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50"
        >
          {busy === "add" ? "Adding…" : "Add + get invite link"}
        </button>
      </form>

      {error && (
        <p role="alert" className="border border-red/40 bg-red/10 p-3 text-sm text-bone">
          {error}
        </p>
      )}

      {invite && (
        <div role="status" className="flex flex-col gap-3 border border-[#25d366]/50 bg-[#25d366]/10 p-4">
          <p className="text-sm text-bone">
            Send this to <strong>{invite.name}</strong>. It works once, for 24 hours: they open it and choose their own
            password.
          </p>
          <input
            ref={linkBox}
            readOnly
            value={invite.link}
            aria-label={`Invite link for ${invite.name}`}
            onFocus={(e) => e.currentTarget.select()}
            className="data w-full border border-steel bg-ink p-2 text-xs text-bone focus:border-blue focus:outline-none"
          />
          {copied === "select" && (
            <p className="text-xs text-mute">The link is selected: press Ctrl+C (on a phone, long-press it → Copy).</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copy}
              className="eyebrow border border-steel px-4 py-2.5 text-bone hover:border-bone/60"
            >
              {copied === "done" ? "Copied ✓" : "Copy link"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Hi ${invite.name}, here's your Trix Arena bookings desk link. Open it and set your password (works once, for 24 hours):\n${invite.link}`,
              )}`}
              target="_blank"
              rel="noreferrer"
              className="eyebrow inline-flex items-center gap-2 bg-[#25d366] px-4 py-2.5 text-ink"
            >
              <WhatsAppIcon className="size-4" /> Send on WhatsApp
            </a>
          </div>
        </div>
      )}

      {!list ? (
        <p className="text-mute">Loading…</p>
      ) : list.length === 0 ? (
        <p className="border border-steel/50 p-4 text-sm text-mute">
          No receptionists yet. Add one above: they&apos;ll see bookings, take payments at the counter and add walk-ins,
          but can&apos;t change prices, see totals or manage staff.
        </p>
      ) : (
        <ul className="flex flex-col border border-steel">
          {list.map((m, i) => {
            const [label, tone] = BADGE[m.status];
            return (
              <li
                key={m.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${i % 2 ? "bg-ink-2" : "bg-ink"}`}
              >
                <div>
                  <p className="font-medium text-bone">
                    {m.name}{" "}
                    <span className={`eyebrow ml-2 inline-block border px-2 py-0.5 text-[0.6rem] ${tone}`}>
                      {label}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-mute">
                    Added {when(m.createdAt)} · {m.lastLoginAt ? `last in ${when(m.lastLoginAt)}` : "never logged in"}
                  </p>
                </div>
                {m.status !== "removed" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy === m.id}
                      onClick={() => void newLink(m)}
                      className="eyebrow border border-steel px-3 py-2 text-[0.65rem] text-bone hover:border-bone/60 disabled:opacity-50"
                    >
                      New invite link
                    </button>
                    <button
                      type="button"
                      disabled={busy === m.id}
                      onClick={() => void remove(m)}
                      className="eyebrow border border-red/50 px-3 py-2 text-[0.65rem] text-red hover:bg-red/10 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

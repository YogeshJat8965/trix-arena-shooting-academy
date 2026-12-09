"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { OwnerDesk } from "./OwnerDesk";
import { ownerPost } from "./ownerApi";

export type Me = { kind: "owner" | "staff"; name: string };
type Status = {
  hasPassword: boolean;
  loggedIn: boolean;
  me: Me | null;
  staff: { id: string; name: string }[];
  email: string | null;
};
/** This device remembers who usually logs in here (a per-device convenience). */
const WHO_KEY = "trix-owner-who";

const box = "mx-auto flex w-full max-w-md flex-col gap-5";
const input =
  "w-full border border-steel bg-ink-2 px-3.5 py-3 text-bone placeholder:text-mute/60 focus:border-blue focus:outline-none";
const primary = "h-12 bg-bone font-sans text-sm font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-50";
const link = "self-start text-sm text-mute underline underline-offset-4 hover:text-bone disabled:opacity-50";

function Title({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="eyebrow text-red">{eyebrow}</span>
      <h1 className="font-display mt-1 text-4xl leading-none font-extrabold uppercase">{children}</h1>
    </div>
  );
}

function Message({ tone, children }: { tone: "error" | "ok"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`border p-3 text-sm text-bone ${tone === "error" ? "border-red/40 bg-red/10" : "border-[#25d366]/50 bg-[#25d366]/10"}`}
    >
      {children}
    </p>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  show,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  show: boolean;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="eyebrow text-mute">{label}</span>
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className={input}
        required
      />
    </label>
  );
}

function ShowToggle({ show, onChange }: { show: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-mute">
      <input type="checkbox" checked={show} onChange={(e) => onChange(e.target.checked)} /> Show password
    </label>
  );
}

/**
 * The owner page's front door. Secret link first (wrong key → "isn't valid"), then:
 *   invite link in the URL → a receptionist sets their password · no owner password yet →
 *   email a setup link to the owner · reset link → the owner chooses a password · logged
 *   out → who + password · logged in → the bookings desk.
 */
export function OwnerGate() {
  const { key } = useParams<{ key: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const resetToken = search.get("reset");
  const inviteToken = search.get("invite");
  const [status, setStatus] = useState<Status | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [mode, setMode] = useState<"desk" | "change">("desk");

  const fetchStatus = useCallback(
    () =>
      ownerPost<Status>("/api/owner/auth", { key, action: "status" }).then(setStatus, (e: Error) =>
        setFatal(e.message === "Not found." ? "This link isn't valid." : e.message),
      ),
    [key],
  );
  const check = useCallback(() => void fetchStatus(), [fetchStatus]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  /** Logged in by a reset link: drop the token from the address bar. */
  const loggedIn = () => {
    router.replace(`/owner/${encodeURIComponent(key)}`);
    setMode("desk");
    check();
  };

  if (fatal)
    return (
      <div className={box}>
        <Title eyebrow="Trix Arena · owner">Bookings</Title>
        <p className="text-mute">{fatal}</p>
      </div>
    );
  if (!status) return <p className="text-mute">Loading…</p>;

  if (inviteToken) return <AcceptInvite ownerKey={key} token={inviteToken} onDone={loggedIn} />;
  if (resetToken)
    return <SetPassword ownerKey={key} token={resetToken} first={!status.hasPassword} onDone={loggedIn} />;
  if (!status.hasPassword) return <FirstTime ownerKey={key} email={status.email} />;
  if (!status.loggedIn || !status.me)
    return <Login ownerKey={key} email={status.email} staff={status.staff} onDone={check} />;
  if (mode === "change")
    return <ChangePassword ownerKey={key} onDone={() => setMode("desk")} onCancel={() => setMode("desk")} />;

  return (
    <OwnerDesk
      me={status.me}
      onLoggedOut={check}
      onChangePassword={() => setMode("change")}
      onLogout={async () => {
        await ownerPost("/api/owner/auth", { key, action: "logout" }).catch(() => undefined);
        check();
      }}
    />
  );
}

/** "Email me a link" (first-time setup and forgot password). */
function SendLink({ ownerKey, email, label }: { ownerKey: string; email: string | null; label: string }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await ownerPost<{ sentTo: string }>("/api/owner/auth", { key: ownerKey, action: "forgot" });
      setSent(r.sentTo);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {sent && (
        <Message tone="ok">
          Link sent to {sent}. Open it on this phone or laptop within 30 minutes. Not there? Check spam.
        </Message>
      )}
      {error && <Message tone="error">{error}</Message>}
      {email ? (
        <button type="button" onClick={send} disabled={busy} className={label === "primary" ? primary : link}>
          {busy
            ? "Sending…"
            : label === "primary"
              ? `Email the link to ${email}`
              : "Forgot password? Email me a reset link"}
        </button>
      ) : (
        <p className="text-sm text-mute">No owner email is set up (OWNER_EMAIL), so a link can&apos;t be sent.</p>
      )}
    </>
  );
}

function FirstTime({ ownerKey, email }: { ownerKey: string; email: string | null }) {
  return (
    <div className={box}>
      <Title eyebrow="Trix Arena · owner">Set a password</Title>
      <p className="text-mute">
        This page needs a password. For safety it can only be set from a link sent to the owner&apos;s email
        {email ? ` (${email})` : ""}.
      </p>
      <SendLink ownerKey={ownerKey} email={email} label="primary" />
    </div>
  );
}

function Login({
  ownerKey,
  email,
  staff,
  onDone,
}: {
  ownerKey: string;
  email: string | null;
  staff: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [who, setWho] = useState(() => {
    try {
      const saved = localStorage.getItem(WHO_KEY);
      return saved && (saved === "owner" || staff.some((s) => s.id === saved)) ? saved : "owner";
    } catch {
      return "owner";
    }
  });
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ownerPost("/api/owner/auth", { key: ownerKey, action: "login", who, password });
      try {
        localStorage.setItem(WHO_KEY, who);
      } catch {
        /* private mode: just don't remember */
      }
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className={box}>
      <Title eyebrow="Trix Arena · desk">Log in</Title>
      {staff.length > 0 && (
        <label className="flex flex-col gap-2">
          <span className="eyebrow text-mute">Who&apos;s logging in?</span>
          <select
            value={who}
            onChange={(e) => {
              setWho(e.target.value);
              setError(null);
            }}
            className={input}
          >
            <option value="owner">Owner</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (reception)
              </option>
            ))}
          </select>
        </label>
      )}
      <PasswordInput
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        show={show}
      />
      <ShowToggle show={show} onChange={setShow} />
      {error && <Message tone="error">{error}</Message>}
      <button type="submit" disabled={busy || !password} className={primary}>
        {busy ? "Checking…" : "Log in"}
      </button>
      {who === "owner" ? (
        <SendLink ownerKey={ownerKey} email={email} label="forgot" />
      ) : (
        <p className="text-sm text-mute">Forgot your password? Ask the owner for a new invite link.</p>
      )}
    </form>
  );
}

/** A receptionist's invite link: greet them by name, let them choose a password. */
function AcceptInvite({ ownerKey, token, onDone }: { ownerKey: string; token: string; onDone: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [dead, setDead] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    ownerPost<{ name: string }>("/api/owner/auth", { key: ownerKey, action: "invite", token }).then(
      (r) => live && setName(r.name),
      (e: Error) => live && setDead(e.message),
    );
    return () => {
      live = false;
    };
  }, [ownerKey, token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      const r = await ownerPost<{ name: string }>("/api/owner/auth", {
        key: ownerKey,
        action: "accept",
        token,
        password,
      });
      try {
        const list = await ownerPost<Status>("/api/owner/auth", { key: ownerKey, action: "status" });
        const meId = list.staff.find((s) => s.name === r.name)?.id;
        if (meId) localStorage.setItem(WHO_KEY, meId);
      } catch {
        /* not remembering is fine */
      }
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (dead)
    return (
      <div className={box}>
        <Title eyebrow="Trix Arena · desk">Invite link</Title>
        <Message tone="error">{dead}</Message>
      </div>
    );
  if (!name) return <p className="text-mute">Loading…</p>;
  return (
    <form onSubmit={submit} noValidate className={box}>
      <Title eyebrow="Trix Arena · desk">Welcome, {name}</Title>
      <p className="text-sm text-mute">
        Choose your password for the bookings desk: at least 10 characters, with letters and numbers. You&apos;ll stay
        logged in on this device.
      </p>
      <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="new-password" show={show} />
      <PasswordInput label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" show={show} />
      <ShowToggle show={show} onChange={setShow} />
      {error && <Message tone="error">{error}</Message>}
      <button type="submit" disabled={busy || !password || !again} className={primary}>
        {busy ? "Saving…" : "Save password and start"}
      </button>
    </form>
  );
}

function SetPassword({
  ownerKey,
  token,
  first,
  onDone,
}: {
  ownerKey: string;
  token: string;
  first: boolean;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      await ownerPost("/api/owner/auth", { key: ownerKey, action: "reset", token, password });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className={box}>
      <Title eyebrow="Trix Arena · owner">{first ? "Set a password" : "New password"}</Title>
      <p className="text-sm text-mute">
        Make it strong: at least 10 characters, with letters and numbers. This device stays logged in; every other
        device is logged out.
      </p>
      <PasswordInput
        label="New password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        show={show}
      />
      <PasswordInput label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" show={show} />
      <ShowToggle show={show} onChange={setShow} />
      {error && <Message tone="error">{error}</Message>}
      <button type="submit" disabled={busy || !password || !again} className={primary}>
        {busy ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}

function ChangePassword({
  ownerKey,
  onDone,
  onCancel,
}: {
  ownerKey: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setError("The two new passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      await ownerPost("/api/owner/auth", { key: ownerKey, action: "change", current, password });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (done)
    return (
      <div className={box}>
        <Title eyebrow="Trix Arena · owner">Password changed</Title>
        <Message tone="ok">Saved. Other phones and laptops are logged out; this one stays logged in.</Message>
        <button type="button" onClick={onDone} className={primary}>
          Back to bookings
        </button>
      </div>
    );
  return (
    <form onSubmit={submit} noValidate className={box}>
      <Title eyebrow="Trix Arena · owner">Change password</Title>
      <PasswordInput
        label="Current password"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        show={show}
      />
      <PasswordInput
        label="New password (10+ characters, letters and numbers)"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        show={show}
      />
      <PasswordInput
        label="Type the new one again"
        value={again}
        onChange={setAgain}
        autoComplete="new-password"
        show={show}
      />
      <ShowToggle show={show} onChange={setShow} />
      {error && <Message tone="error">{error}</Message>}
      <button type="submit" disabled={busy || !current || !password || !again} className={primary}>
        {busy ? "Saving…" : "Change password"}
      </button>
      <button type="button" onClick={onCancel} className={link}>
        Cancel
      </button>
    </form>
  );
}

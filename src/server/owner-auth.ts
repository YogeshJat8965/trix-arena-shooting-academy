import "server-only";
import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { BookingError } from "@/lib/booking/types";
import { logActivity } from "./activity";
import { db } from "./db";
import { ownerAuth, staff, type OwnerAuthRow, type StaffRow } from "./db/schema";
import { sendEmail } from "./email/send";
import { ownerPasswordEmail } from "./email/templates";
import { env } from "./env";

/**
 * The owner page (/owner/<OWNER_KEY>) has two locks: the secret link, and a login.
 * Two kinds of people log in:
 *  - the owner: password set (first time) or reset only through a link emailed to
 *    OWNER_EMAIL, so someone who gets hold of the page link can't take it over;
 *  - receptionists the owner adds: each gets an invite link (24 hours, one use) and sets
 *    their own password. The owner can send a new link (forgot password) or remove them,
 *    which ends their sessions at once.
 * Logging in gives an HttpOnly cookie, signed with BOOKING_SECRET, naming who it is. It
 * lasts a year and is renewed whenever the page is used, so the reception device stays
 * logged in. It carries the person's password version, so a password change, a new
 * invite or a removal signs out every device. Passwords: 10+ characters, letters and
 * numbers. No lockout after wrong tries: the secret link is the first lock, and scrypt
 * makes each guess slow.
 */

export const SESSION_COOKIE = "trix_owner";
export const SESSION_DAYS = 365;
/** Renew the cookie once it's this old, so a device in daily use never gets logged out. */
const RENEW_AFTER_DAYS = 1;
const RESET_MINUTES = 30;
const INVITE_HOURS = 24;
const RESEND_GAP_MS = 60_000;
const ROW = "owner";

/** Who is logged in. */
export type Actor = { kind: "owner"; id: "owner"; name: string } | { kind: "staff"; id: string; name: string };
export const OWNER: Actor = { kind: "owner", id: "owner", name: "Owner" };

/** The login cookie: HttpOnly (scripts can't read it), same-site only, HTTPS-only when live. "" clears it. */
export function sessionCookie(value: string) {
  const secure = env().siteUrl.startsWith("https://") ? "; Secure" : "";
  const age = value ? SESSION_DAYS * 86_400 : 0;
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`;
}

const unauthorized = () => new BookingError("unauthorized", "Please log in.");
const invalid = (m: string) => new BookingError("invalid", m);
const ownerOnly = () => new BookingError("invalid", "Only the owner can do that.");

function assertKey(key: string) {
  const want = env().ownerKey;
  const a = Buffer.from(key);
  const b = Buffer.from(want);
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) throw invalid("Not found.");
}

// ------------------------------------------------------------------ password hashing

const scryptAsync = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${(await scryptAsync(password, salt)).toString("base64url")}`;
}

async function checkPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const got = await scryptAsync(password, Buffer.from(salt, "base64url"));
  const want = Buffer.from(hash, "base64url");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Strong enough for a page that's always logged in at the counter. */
function validNewPassword(p: unknown): string {
  if (typeof p !== "string" || p.length < 10) throw invalid("Use at least 10 characters.");
  if (p.length > 128) throw invalid("That's too long. Use up to 128 characters.");
  if (!/[a-z]/i.test(p) || !/\d/.test(p)) throw invalid("Use both letters and numbers.");
  return p;
}

// ------------------------------------------------------------------ signed tokens

type Purpose = "session" | "reset" | "invite";

/** `<who>.<expiry ms>.<password version>.<signature>`: sessions, reset links, invite links. */
function sign(purpose: Purpose, who: string, exp: number, version: number) {
  const { secret, ownerKey } = env();
  const sig = createHmac("sha256", secret)
    .update(`${purpose}|${ownerKey}|${who}|${exp}|${version}`)
    .digest("base64url");
  return `${who}.${exp}.${version}.${sig}`;
}

/** A token's signed fields, if it's genuine and not expired (versions are checked by the caller). */
function readToken(purpose: Purpose, token: unknown, now: Date) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [who, expS, versionS] = parts;
  const exp = Number(expS);
  const version = Number(versionS);
  if (!who || !exp || !Number.isInteger(version) || exp < now.getTime()) return null;
  const want = Buffer.from(sign(purpose, who, exp, version));
  const got = Buffer.from(token);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  return { who, exp, version };
}

const sessionFor = (who: string, version: number, now: Date) =>
  sign("session", who, now.getTime() + SESSION_DAYS * 86_400_000, version);

/** A fresh token for a valid session that's more than a day old (null = keep the current one). */
const renewal = (t: { who: string; exp: number; version: number }, now: Date) =>
  now.getTime() - (t.exp - SESSION_DAYS * 86_400_000) > RENEW_AFTER_DAYS * 86_400_000
    ? sessionFor(t.who, t.version, now)
    : null;

// ------------------------------------------------------------------ rows

async function authRow(): Promise<OwnerAuthRow> {
  const d = await db();
  await d.insert(ownerAuth).values({ id: ROW }).onConflictDoNothing();
  const [row] = await d.select().from(ownerAuth).where(eq(ownerAuth.id, ROW));
  return row;
}

async function staffRow(id: string): Promise<StaffRow | undefined> {
  const [row] = await (await db()).select().from(staff).where(eq(staff.id, id));
  return row;
}

/** "trixshootingacademy@outlook.com" → "tr***@outlook.com" */
const mask = (email: string) => {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}***@${domain ?? ""}`;
};
const ownerEmail = () =>
  env()
    .ownerEmail.split(",")
    .map((s) => s.trim())
    .find(Boolean) ?? "";

/** The person behind a session token, or null (expired, forged, password changed, removed). */
async function sessionActor(session: string, now: Date) {
  const t = readToken("session", session, now);
  if (!t) return null;
  if (t.who === "owner") {
    const row = await authRow();
    return row.passwordHash && row.version === t.version ? { actor: OWNER, t } : null;
  }
  const row = await staffRow(t.who);
  return row?.active && row.passwordHash && row.version === t.version
    ? { actor: { kind: "staff", id: row.id, name: row.name } as Actor, t }
    : null;
}

// ------------------------------------------------------------------ what the page calls

/**
 * The login screen's state: is the owner's password set, is this browser logged in (and
 * as whom), the receptionists who can log in, and where owner reset links go (masked).
 * `renew` is a fresh session token when the current one should be extended.
 */
export async function ownerStatus(key: string, session: string, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  const email = ownerEmail();
  const me = await sessionActor(session, now);
  const people = await (
    await db()
  )
    .select({ id: staff.id, name: staff.name, passwordHash: staff.passwordHash })
    .from(staff)
    .where(eq(staff.active, true))
    .orderBy(asc(staff.name));
  return {
    hasPassword: !!row.passwordHash,
    loggedIn: !!me,
    me: me ? { kind: me.actor.kind, name: me.actor.name } : null,
    staff: people.filter((p) => p.passwordHash).map((p) => ({ id: p.id, name: p.name })),
    email: email ? mask(email) : null,
    renew: me ? renewal(me.t, now) : null,
  };
}

/**
 * Who is logged in, or "unauthorized". `renew` is a fresh token when the cookie should
 * be extended (routes set it). Every owner page API starts here.
 */
export async function requireActor(key: string, session: string, now = new Date()) {
  assertKey(key);
  const me = await sessionActor(session, now);
  if (!me) throw unauthorized();
  return { actor: me.actor, renew: renewal(me.t, now) };
}

/** Logged in as anyone (owner or receptionist); returns the renewal token, if due. */
export async function assertOwnerSession(key: string, session: string, now = new Date()) {
  return (await requireActor(key, session, now)).renew;
}

/** Logged in as the owner. */
async function requireOwner(key: string, session: string, now: Date) {
  const { actor } = await requireActor(key, session, now);
  if (actor.kind !== "owner") throw ownerOnly();
  return actor;
}

/**
 * Logged in as the owner AND the owner's password typed again: for actions that can't be
 * undone (cancelling a booking), so an unlocked phone at the counter isn't enough.
 */
export async function requireOwnerPassword(key: string, session: string, password: unknown, now = new Date()) {
  const actor = await requireOwner(key, session, now);
  const row = await authRow();
  if (typeof password !== "string" || !password) throw invalid("Enter your password to confirm.");
  if (!row.passwordHash || !(await checkPassword(password, row.passwordHash)))
    throw invalid("Wrong password. Nothing was cancelled.");
  return actor;
}

/** Owner's password → session token (the route puts it in the cookie). */
export async function ownerLogin(key: string, password: unknown, now = new Date()) {
  return login(key, "owner", password, now);
}

/** `who` ("owner" or a receptionist's id) + password → session token. */
export async function login(key: string, who: unknown, password: unknown, now = new Date()) {
  assertKey(key);
  if (who === "owner" || who === undefined) {
    const row = await authRow();
    if (!row.passwordHash) throw invalid("No password is set yet. Use the email link to set one.");
    if (typeof password !== "string" || !(await checkPassword(password, row.passwordHash)))
      throw invalid("Wrong password. Try again, or reset it from the email link.");
    await logActivity({ actor: "owner", action: "login" }, now);
    return { session: sessionFor("owner", row.version, now), name: OWNER.name };
  }
  const row = typeof who === "string" ? await staffRow(who) : undefined;
  if (!row?.active || !row.passwordHash) throw invalid("Pick your name from the list.");
  if (typeof password !== "string" || !(await checkPassword(password, row.passwordHash)))
    throw invalid("Wrong password. Forgot it? Ask the owner for a new invite link.");
  await (await db()).update(staff).set({ lastLoginAt: now }).where(eq(staff.id, row.id));
  await logActivity({ actor: row.id, action: "login" }, now);
  return { session: sessionFor(row.id, row.version, now), name: row.name };
}

/** Email a set / reset link for the owner to OWNER_EMAIL. At most one a minute. */
export async function ownerForgot(key: string, now = new Date()) {
  assertKey(key);
  const email = ownerEmail();
  if (!email) throw new BookingError("closed", "No owner email is set up, so a link can't be sent.");
  const row = await authRow();
  if (row.resetSentAt && now.getTime() - row.resetSentAt.getTime() < RESEND_GAP_MS)
    throw new BookingError("too_many", "A link was just sent. Check the inbox (and spam), or try again in a minute.");
  const token = sign("reset", "owner", now.getTime() + RESET_MINUTES * 60_000, row.version);
  const { siteUrl } = env();
  const link = `${siteUrl}/owner/${encodeURIComponent(key)}?reset=${encodeURIComponent(token)}`;
  await sendEmail(ownerPasswordEmail(email, link, siteUrl, !row.passwordHash));
  await (await db()).update(ownerAuth).set({ resetSentAt: now }).where(eq(ownerAuth.id, ROW));
  return { sentTo: mask(email) };
}

/** The emailed link: set a new owner password, sign out everything else, log this browser in. */
export async function ownerReset(key: string, token: unknown, password: unknown, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  const t = readToken("reset", token, now);
  if (!t || t.who !== "owner" || t.version !== row.version)
    throw invalid("This link has expired or was already used. Ask for a new one.");
  return setOwnerPassword(validNewPassword(password), row, now);
}

/** Logged in: change your own password (needs the current one). Your other devices are signed out. */
export async function ownerChange(key: string, session: string, current: unknown, password: unknown, now = new Date()) {
  const { actor } = await requireActor(key, session, now);
  if (actor.kind === "owner") {
    const row = await authRow();
    if (typeof current !== "string" || !(await checkPassword(current, row.passwordHash ?? "")))
      throw invalid("The current password isn't right.");
    return setOwnerPassword(validNewPassword(password), row, now);
  }
  const row = (await staffRow(actor.id))!;
  if (typeof current !== "string" || !(await checkPassword(current, row.passwordHash ?? "")))
    throw invalid("The current password isn't right.");
  return setStaffPassword(validNewPassword(password), row, now);
}

async function setOwnerPassword(password: string, row: OwnerAuthRow, now: Date) {
  const [updated] = await (
    await db()
  )
    .update(ownerAuth)
    .set({ passwordHash: await hashPassword(password), version: row.version + 1, resetSentAt: null })
    .where(eq(ownerAuth.id, ROW))
    .returning();
  return { session: sessionFor("owner", updated.version, now) };
}

async function setStaffPassword(password: string, row: StaffRow, now: Date) {
  const [updated] = await (
    await db()
  )
    .update(staff)
    .set({ passwordHash: await hashPassword(password), version: row.version + 1, lastLoginAt: now })
    .where(eq(staff.id, row.id))
    .returning();
  return { session: sessionFor(row.id, updated.version, now), name: row.name };
}

// ------------------------------------------------------------------ receptionists (owner manages)

export type StaffMember = {
  id: string;
  name: string;
  /** invited: link sent, password not set yet · active: can log in · removed */
  status: "invited" | "active" | "removed";
  createdAt: string;
  lastLoginAt: string | null;
};

const toMember = (r: StaffRow): StaffMember => ({
  id: r.id,
  name: r.name,
  status: !r.active ? "removed" : r.passwordHash ? "active" : "invited",
  createdAt: r.createdAt.toISOString(),
  lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
});

const inviteLink = (key: string, row: StaffRow, now: Date) => {
  const token = sign("invite", row.id, now.getTime() + INVITE_HOURS * 3_600_000, row.version);
  return `${env().siteUrl}/owner/${encodeURIComponent(key)}?invite=${encodeURIComponent(token)}`;
};

export async function staffList(key: string, session: string, now = new Date()): Promise<StaffMember[]> {
  await requireOwner(key, session, now);
  const rows = await (await db()).select().from(staff).orderBy(asc(staff.createdAt));
  return rows.map(toMember);
}

/** Add a receptionist by name; returns their invite link (24 hours, one use). */
export async function staffAdd(key: string, session: string, name: unknown, now = new Date()) {
  await requireOwner(key, session, now);
  const clean = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (clean.length < 2 || clean.length > 40) throw invalid("Enter a name (2–40 characters).");
  if (clean.toLowerCase() === "owner") throw invalid("Pick another name.");
  const d = await db();
  const taken = await d.select({ name: staff.name }).from(staff).where(eq(staff.active, true));
  if (taken.some((t) => t.name.toLowerCase() === clean.toLowerCase()))
    throw invalid(`${clean} is already on the list. Use a different name (add a surname or initial).`);
  const [row] = await d.insert(staff).values({ id: randomUUID(), name: clean, createdAt: now }).returning();
  await logActivity({ actor: "owner", action: "staff_added", detail: clean }, now);
  return { member: toMember(row), link: inviteLink(key, row, now) };
}

/** A new invite link (they forgot their password): old links and their sessions stop working. */
export async function staffInvite(key: string, session: string, id: unknown, now = new Date()) {
  await requireOwner(key, session, now);
  const row = typeof id === "string" ? await staffRow(id) : undefined;
  if (!row?.active) throw invalid("That person isn't on the list.");
  const [updated] = await (
    await db()
  )
    .update(staff)
    .set({ version: row.version + 1 })
    .where(eq(staff.id, row.id))
    .returning();
  await logActivity({ actor: "owner", action: "staff_invite", detail: row.name }, now);
  return { member: toMember(updated), link: inviteLink(key, updated, now) };
}

/** Remove a receptionist: they're logged out everywhere and can't log in again. */
export async function staffRemove(key: string, session: string, id: unknown, now = new Date()) {
  await requireOwner(key, session, now);
  const row = typeof id === "string" ? await staffRow(id) : undefined;
  if (!row?.active) throw invalid("That person isn't on the list.");
  const [updated] = await (
    await db()
  )
    .update(staff)
    .set({ active: false, version: row.version + 1 })
    .where(and(eq(staff.id, row.id), eq(staff.active, true)))
    .returning();
  await logActivity({ actor: "owner", action: "staff_removed", detail: row.name }, now);
  return toMember(updated ?? row);
}

/** Who an invite link is for (to greet them), if it's still valid. */
export async function inviteInfo(key: string, token: unknown, now = new Date()) {
  assertKey(key);
  const t = readToken("invite", token, now);
  const row = t ? await staffRow(t.who) : undefined;
  if (!t || !row?.active || row.version !== t.version)
    throw invalid("This invite link has expired or was already used. Ask the owner for a new one.");
  return { name: row.name };
}

/** The invite link: the receptionist sets their password and is logged in. The link then stops working. */
export async function acceptInvite(key: string, token: unknown, password: unknown, now = new Date()) {
  assertKey(key);
  const t = readToken("invite", token, now);
  const row = t ? await staffRow(t.who) : undefined;
  if (!t || !row?.active || row.version !== t.version)
    throw invalid("This invite link has expired or was already used. Ask the owner for a new one.");
  const res = await setStaffPassword(validNewPassword(password), row, now);
  await logActivity({ actor: row.id, action: "login", detail: "joined" }, now);
  return res;
}

/** Display names for actor ids ("owner" → "Owner"), for lists. */
export async function actorNames(): Promise<Map<string, string>> {
  const rows = await (await db()).select({ id: staff.id, name: staff.name }).from(staff);
  return new Map([["owner", OWNER.name], ...rows.map((r) => [r.id, r.name] as [string, string])]);
}

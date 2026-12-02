import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { BookingError } from "@/lib/booking/types";
import { db } from "./db";
import { ownerAuth, type OwnerAuthRow } from "./db/schema";
import { sendEmail } from "./email/send";
import { ownerPasswordEmail } from "./email/templates";
import { env } from "./env";

/**
 * The owner page (/owner/<OWNER_KEY>) has two locks: the secret link, and a password.
 *  - The password is set (first time) or reset only through a link emailed to OWNER_EMAIL,
 *    so someone who gets hold of the page link still can't take it over.
 *  - Logging in gives an HttpOnly cookie, signed with BOOKING_SECRET. The reception
 *    device stays logged in: the cookie lasts a year and is renewed whenever the page is
 *    used. It carries the password version, so changing or resetting the password signs
 *    out every device.
 *  - Passwords must be strong (10+ characters, letters and numbers). No lockout after
 *    wrong tries: the secret link is the first lock, and scrypt makes each guess slow.
 */

export const SESSION_COOKIE = "trix_owner";
export const SESSION_DAYS = 365;
/** Renew the cookie once it's this old, so a device in daily use never gets logged out. */
const RENEW_AFTER_DAYS = 1;
const RESET_MINUTES = 30;
const RESEND_GAP_MS = 60_000;
const ROW = "owner";

/** The login cookie: HttpOnly (scripts can't read it), same-site only, HTTPS-only when live. "" clears it. */
export function sessionCookie(value: string) {
  const secure = env().siteUrl.startsWith("https://") ? "; Secure" : "";
  const age = value ? SESSION_DAYS * 86_400 : 0;
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`;
}

const unauthorized = () => new BookingError("unauthorized", "Please log in.");
const invalid = (m: string) => new BookingError("invalid", m);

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

/** `<expiry ms>.<password version>.<signature>`, for sessions and reset links. */
function sign(purpose: "session" | "reset", exp: number, version: number) {
  const { secret, ownerKey } = env();
  const sig = createHmac("sha256", secret).update(`${purpose}|${ownerKey}|${exp}|${version}`).digest("base64url");
  return `${exp}.${version}.${sig}`;
}

function verify(purpose: "session" | "reset", token: string, row: OwnerAuthRow, now: Date) {
  const [exp, version] = token.split(".").map(Number);
  if (!exp || !Number.isFinite(version) || exp < now.getTime() || version !== row.version) return false;
  const want = Buffer.from(sign(purpose, exp, version));
  const got = Buffer.from(token);
  return got.length === want.length && timingSafeEqual(got, want);
}

const sessionFor = (row: OwnerAuthRow, now: Date) =>
  sign("session", now.getTime() + SESSION_DAYS * 86_400_000, row.version);

/** A fresh cookie for a valid session that's more than a day old (null = keep the current one). */
function renewal(session: string, row: OwnerAuthRow, now: Date) {
  const exp = Number(session.split(".")[0]);
  const issued = exp - SESSION_DAYS * 86_400_000;
  return now.getTime() - issued > RENEW_AFTER_DAYS * 86_400_000 ? sessionFor(row, now) : null;
}

// ------------------------------------------------------------------ the row

async function authRow(): Promise<OwnerAuthRow> {
  const d = await db();
  await d.insert(ownerAuth).values({ id: ROW }).onConflictDoNothing();
  const [row] = await d.select().from(ownerAuth).where(eq(ownerAuth.id, ROW));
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

// ------------------------------------------------------------------ what the page calls

/**
 * Is a password set, is this browser logged in, and where reset links go (masked).
 * `renew` is a fresh session token when the current one should be extended.
 */
export async function ownerStatus(key: string, session: string, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  const email = ownerEmail();
  const loggedIn = !!row.passwordHash && verify("session", session, row, now);
  return {
    hasPassword: !!row.passwordHash,
    loggedIn,
    email: email ? mask(email) : null,
    renew: loggedIn ? renewal(session, row, now) : null,
  };
}

/**
 * Throws "unauthorized" unless the session cookie is valid for the current password.
 * Returns a renewed token when the cookie should be extended (the route sets it).
 */
export async function assertOwnerSession(key: string, session: string, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  if (!row.passwordHash || !verify("session", session, row, now)) throw unauthorized();
  return renewal(session, row, now);
}

/** Password → session token (the route puts it in the cookie). */
export async function ownerLogin(key: string, password: unknown, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  if (!row.passwordHash) throw invalid("No password is set yet. Use the email link to set one.");
  if (typeof password !== "string" || !(await checkPassword(password, row.passwordHash)))
    throw invalid("Wrong password. Try again, or reset it from the email link.");
  return { session: sessionFor(row, now) };
}

/** Email a set / reset link to OWNER_EMAIL. At most one a minute. */
export async function ownerForgot(key: string, now = new Date()) {
  assertKey(key);
  const email = ownerEmail();
  if (!email) throw new BookingError("closed", "No owner email is set up, so a link can't be sent.");
  const row = await authRow();
  if (row.resetSentAt && now.getTime() - row.resetSentAt.getTime() < RESEND_GAP_MS)
    throw new BookingError("too_many", "A link was just sent. Check the inbox (and spam), or try again in a minute.");
  const token = sign("reset", now.getTime() + RESET_MINUTES * 60_000, row.version);
  const { siteUrl } = env();
  const link = `${siteUrl}/owner/${encodeURIComponent(key)}?reset=${encodeURIComponent(token)}`;
  await sendEmail(ownerPasswordEmail(email, link, siteUrl, !row.passwordHash));
  await (await db()).update(ownerAuth).set({ resetSentAt: now }).where(eq(ownerAuth.id, ROW));
  return { sentTo: mask(email) };
}

/** The emailed link: set a new password, sign out everything else, log this browser in. */
export async function ownerReset(key: string, token: unknown, password: unknown, now = new Date()) {
  assertKey(key);
  const row = await authRow();
  if (typeof token !== "string" || !verify("reset", token, row, now))
    throw invalid("This link has expired or was already used. Ask for a new one.");
  return setPassword(validNewPassword(password), row, now);
}

/** Logged in: change the password (needs the current one). Other devices are signed out. */
export async function ownerChange(key: string, session: string, current: unknown, password: unknown, now = new Date()) {
  await assertOwnerSession(key, session, now);
  const row = await authRow();
  if (typeof current !== "string" || !(await checkPassword(current, row.passwordHash ?? "")))
    throw invalid("The current password isn't right.");
  return setPassword(validNewPassword(password), row, now);
}

async function setPassword(password: string, row: OwnerAuthRow, now: Date) {
  const [updated] = await (
    await db()
  )
    .update(ownerAuth)
    .set({
      passwordHash: await hashPassword(password),
      version: row.version + 1,
      resetSentAt: null,
    })
    .where(eq(ownerAuth.id, ROW))
    .returning();
  return { session: sessionFor(updated, now) };
}

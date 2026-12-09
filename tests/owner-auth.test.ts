import { execFileSync } from "node:child_process";
import { scryptSync, timingSafeEqual } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingError } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * The owner page's password: set and reset only through a link emailed to the owner,
 * login lockout, password change signing out other devices.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "trixshootingacademy@outlook.com";
  process.env.OWNER_KEY = "secret-owner-link";
  process.env.BOOKING_SECRET = "auth-test-secret";
  delete process.env.RESEND_API_KEY;
  return { sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email) => {
    sent.push(m);
  },
}));

import { ownerBookings } from "@/server/booking/service";
import { db } from "@/server/db";
import { migrateTestDb } from "./pg";
import { activity, bookings, ownerAuth, staff } from "@/server/db/schema";
import { assertOwnerSession, ownerChange, ownerForgot, ownerLogin, ownerReset, ownerStatus } from "@/server/owner-auth";

const KEY = "secret-owner-link";
const T0 = new Date("2026-12-01T06:30:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? `${e.code}: ${e.message}` : `crash: ${e}`),
  );
const code = async (p: Promise<unknown>) => (await outcome(p)).split(":")[0];
const lastLink = () => sent.at(-1)!.text!.match(/https?:\/\/\S+/)![0];
const tokenOf = (link: string) => decodeURIComponent(new URL(link).searchParams.get("reset")!);

beforeAll(migrateTestDb);
beforeEach(async () => {
  // every table this page reads: another test file may have left rows (a shared Postgres)
  for (const t of [ownerAuth, bookings, staff, activity]) await (await db()).delete(t);
  sent.length = 0;
});

describe("owner page login", () => {
  it("first time: no password, so the setup link goes to the owner's email only", async () => {
    expect(await ownerStatus(KEY, "", T0)).toEqual({
      hasPassword: false,
      loggedIn: false,
      me: null,
      staff: [],
      email: "tr***@outlook.com",
      renew: null,
    });
    expect(await code(ownerLogin(KEY, "anything", T0))).toBe("invalid");
    expect(await code(ownerBookings(KEY, "", T0))).toBe("unauthorized");

    expect(await ownerForgot(KEY, T0)).toEqual({ sentTo: "tr***@outlook.com" });
    expect(sent[0].to).toBe("trixshootingacademy@outlook.com");
    expect(sent[0].subject).toContain("Set your owner page password");
    expect(lastLink()).toMatch(/^http:\/\/localhost:3000\/owner\/secret-owner-link\?reset=/);

    // a second email straight away is refused (no spamming the owner)
    expect(await code(ownerForgot(KEY, at(0.5)))).toBe("too_many");

    expect(await outcome(ownerReset(KEY, tokenOf(lastLink()), "short1", at(1)))).toContain("at least 10");
    expect(await outcome(ownerReset(KEY, tokenOf(lastLink()), "onlyletterspassword", at(1)))).toContain(
      "letters and numbers",
    );
    const { session } = await ownerReset(KEY, tokenOf(lastLink()), "RangeOwner2026", at(1));
    expect(await ownerStatus(KEY, session, at(2))).toMatchObject({ hasPassword: true, loggedIn: true });
    expect(await ownerBookings(KEY, session, at(2))).toEqual([]);

    // the link is single use
    expect(await outcome(ownerReset(KEY, tokenOf(lastLink()), "AnotherPass11", at(3)))).toContain(
      "expired or was already used",
    );
  });

  it("the wrong link (key) gets nothing, not even a reset email", async () => {
    expect(await code(ownerStatus("guess", "", T0))).toBe("invalid");
    expect(await code(ownerForgot("guess", T0))).toBe("invalid");
    expect(sent).toHaveLength(0);
  });

  it("login stays on (renewed while used); wrong passwords never lock it", async () => {
    await ownerForgot(KEY, T0);
    await ownerReset(KEY, tokenOf(lastLink()), "RangeOwner2026", T0);

    const { session } = await ownerLogin(KEY, "RangeOwner2026", at(1));
    expect(await assertOwnerSession(KEY, session, at(2))).toBeNull(); // fresh: no renewal yet
    expect(await code(assertOwnerSession(KEY, "123.1.forged", at(2)))).toBe("unauthorized");

    // still logged in 300 days later, and the cookie is renewed for another year
    const day = 24 * 60;
    const renewed = await assertOwnerSession(KEY, session, at(300 * day));
    expect(renewed).toBeTruthy();
    expect((await ownerStatus(KEY, session, at(300 * day))).renew).toBeTruthy();
    await assertOwnerSession(KEY, renewed!, at(600 * day));
    expect(await code(assertOwnerSession(KEY, session, at(400 * day)))).toBe("unauthorized"); // the old one ran out

    for (let i = 0; i < 12; i++) expect(await outcome(ownerLogin(KEY, "nope", at(2)))).toContain("Wrong password");
    expect(await code(ownerLogin(KEY, "RangeOwner2026", at(2)))).toBe("ok");
  });

  it("changing the password signs out every other device; forgot resets it from the email", async () => {
    await ownerForgot(KEY, T0);
    const { session: phone } = await ownerReset(KEY, tokenOf(lastLink()), "RangeOwner2026", T0);
    const { session: laptop } = await ownerLogin(KEY, "RangeOwner2026", at(1));

    expect(await code(ownerChange(KEY, laptop, "wrong-current", "BrandNewPass77", at(2)))).toBe("invalid");
    const { session: laptop2 } = await ownerChange(KEY, laptop, "RangeOwner2026", "BrandNewPass77", at(2));
    expect(await code(assertOwnerSession(KEY, phone, at(3)))).toBe("unauthorized");
    expect(await code(assertOwnerSession(KEY, laptop, at(3)))).toBe("unauthorized");
    await assertOwnerSession(KEY, laptop2, at(3));
    expect(await code(ownerLogin(KEY, "RangeOwner2026", at(3)))).toBe("invalid");

    // forgot it: reset link by email, old link from before is dead
    await ownerForgot(KEY, at(5));
    expect(sent.at(-1)!.subject).toContain("Reset your owner page password");
    const { session } = await ownerReset(KEY, tokenOf(lastLink()), "AfterReset2026", at(6));
    await assertOwnerSession(KEY, session, at(7));
    expect(await code(assertOwnerSession(KEY, laptop2, at(7)))).toBe("unauthorized");
    expect(await code(ownerReset(KEY, tokenOf(lastLink()), "AgainAgain111", at(8)))).toBe("invalid");

    // reset links expire after 30 minutes
    await ownerForgot(KEY, at(10));
    expect(await code(ownerReset(KEY, tokenOf(lastLink()), "TooLatePass99", at(41)))).toBe("invalid");
  });

  it("stores only a salted hash", async () => {
    await ownerForgot(KEY, T0);
    await ownerReset(KEY, tokenOf(lastLink()), "RangeOwner2026", T0);
    const [row] = await (await db()).select().from(ownerAuth);
    expect(row.passwordHash).toMatch(/^scrypt\$/);
    expect(row.passwordHash).not.toContain("RangeOwner2026");
  });

  it("scripts/owner-password.mjs: a password set straight in the database logs in", async () => {
    const run = (password: string) =>
      execFileSync("node", ["scripts/owner-password.mjs"], { input: password, encoding: "utf8" });
    expect(() => run("weakpass")).toThrow(); // too short, no digits: refused, nothing printed to run
    const statement = run("CounterDesk2026").match(/INSERT INTO owner_auth[\s\S]+?;/)![0];
    expect(statement).not.toContain("CounterDesk2026"); // only the hash
    await (await db()).execute(sql.raw(statement));
    expect(await ownerStatus(KEY, "", T0)).toMatchObject({ hasPassword: true });
    const { session } = await ownerLogin(KEY, "CounterDesk2026", T0);
    await assertOwnerSession(KEY, session, T0);
    expect(await code(ownerLogin(KEY, "wrong-password-1", T0))).toBe("invalid");

    // running it again (a new password) logs every device out
    await (await db()).execute(sql.raw(run("NewDesk2027pass").match(/INSERT INTO owner_auth[\s\S]+?;/)![0]));
    expect(await code(assertOwnerSession(KEY, session, T0))).toBe("unauthorized");
    expect(await code(ownerLogin(KEY, "NewDesk2027pass", T0))).toBe("ok");
  });

  it("npm run owner:local: the same password on the laptop's own database (migrated first)", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "trix-owner-local-"));
    // the laptop's database: never a DATABASE_URL (the Postgres test run sets one in this process)
    const { DATABASE_URL: _url, ...envNoDb } = process.env;
    void _url;
    const run = (password: string, extra: Record<string, string> = {}) =>
      execFileSync("node", ["scripts/owner-password.mjs", "--local"], {
        input: password,
        encoding: "utf8",
        env: { ...envNoDb, BOOKING_PGLITE_DIR: dir, ...extra },
      });
    try {
      expect(() => run("weakpass")).toThrow(); // still refuses a weak one
      expect(run("CounterDesk2026")).toContain("http://localhost:3000/owner/");
      expect(() => run("CounterDesk2026", { DATABASE_URL: "postgres://x@y/z" })).toThrow(); // that's not the laptop's
      const check = async (password: string) => {
        const c = new PGlite(dir);
        try {
          const [row] = (await c.query<{ password_hash: string; version: number }>("select * from owner_auth")).rows;
          const tables = (
            await c.query<{ t: string }>(
              "select table_name t from information_schema.tables where table_schema = 'public'",
            )
          ).rows;
          const [, salt, hash] = row.password_hash.split("$");
          const got = scryptSync(password.normalize("NFKC"), Buffer.from(salt, "base64url"), 32, {
            N: 16384,
            r: 8,
            p: 1,
          });
          return {
            ok: timingSafeEqual(got, Buffer.from(hash, "base64url")),
            version: row.version,
            tables: tables.map((x) => x.t).sort(),
          };
        } finally {
          await c.close();
        }
      };
      expect(await check("CounterDesk2026")).toEqual({
        ok: true,
        version: 1,
        tables: ["activity", "bookings", "owner_auth", "staff"],
      });
      run("NewDesk2027pass"); // again: new password, version up (logs devices out)
      expect(await check("NewDesk2027pass")).toMatchObject({ ok: true, version: 2 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

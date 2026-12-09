import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingError } from "@/lib/booking/types";
import type { Email } from "@/server/email/send";

/**
 * Receptionists: the owner adds them (invite link, they set their own password), they
 * work the desk with limits (no price changes, undo only their own within 15 minutes,
 * 7 days of past bookings, no staff or everyone's activity), and the owner sees who did
 * what. Removing one logs them out everywhere.
 */
const { sent } = vi.hoisted(() => {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.BOOKING_PGLITE_DIR = "memory://";
  process.env.OWNER_EMAIL = "owner@trix.test";
  process.env.OWNER_KEY = "staff-test-key";
  process.env.BOOKING_SECRET = "staff-test-secret";
  for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "RESEND_API_KEY"])
    delete process.env[k];
  return { sent: [] as Email[] };
});
vi.mock("@/server/email/send", () => ({
  sendEmail: async (m: Email) => {
    sent.push(m);
  },
}));

import {
  cancelBooking,
  collectBalance,
  createDeskBooking,
  ownerActivity,
  ownerBookings,
} from "@/server/booking/service";
import { db } from "@/server/db";
import { activity, bookings, ownerAuth, staff } from "@/server/db/schema";
import {
  acceptInvite,
  inviteInfo,
  login,
  ownerChange,
  ownerForgot,
  ownerReset,
  ownerStatus,
  requireActor,
  staffAdd,
  staffInvite,
  staffList,
  staffRemove,
} from "@/server/owner-auth";
import { migrateTestDb } from "./pg";

const KEY = "staff-test-key";
const T0 = new Date("2026-12-01T06:30:00Z"); // Tue 1 Dec 2026, 12:00 IST
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const DATE = "2026-12-03";
let OWNER = "";

const outcome = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof BookingError ? `${e.code}: ${e.message}` : `crash: ${e}`),
  );
const tokenOf = (link: string) => new URL(link).searchParams.get("invite")!;
const desk = (over: Record<string, unknown> = {}) => ({
  key: KEY,
  packageId: "solo-shooter",
  date: DATE,
  start: "15:00",
  name: "Walk-in",
  email: "walkin@example.com",
  price: 1999,
  paid: 500,
  paidVia: "cash",
  ...over,
});

/** Owner adds a receptionist, they accept the invite; returns their id and session. */
async function hire(name: string, password = `${name}Desk2026`) {
  const { member, link } = await staffAdd(KEY, OWNER, name, T0);
  const { session } = await acceptInvite(KEY, tokenOf(link), password, T0);
  return { id: member.id, session, password };
}

beforeAll(migrateTestDb);
beforeEach(async () => {
  const d = await db();
  for (const t of [bookings, ownerAuth, staff, activity]) await d.delete(t);
  sent.length = 0;
  await ownerForgot(KEY, T0);
  const token = new URL(sent.at(-1)!.text!.match(/https?:\/\/\S+/)![0]).searchParams.get("reset")!;
  OWNER = (await ownerReset(KEY, token, "OwnerDesk2026", T0)).session;
});

describe("receptionists", () => {
  it("owner adds one, they set their own password from the invite link, then log in by name", async () => {
    const { member, link } = await staffAdd(KEY, OWNER, "  Ramesh   Kumar ", T0);
    expect(member).toMatchObject({ name: "Ramesh Kumar", status: "invited", lastLoginAt: null });
    expect(link).toMatch(/\/owner\/staff-test-key\?invite=/);
    expect(await inviteInfo(KEY, tokenOf(link), T0)).toEqual({ name: "Ramesh Kumar" });
    expect((await ownerStatus(KEY, "", T0)).staff).toEqual([]); // not until they set a password

    expect(await outcome(acceptInvite(KEY, tokenOf(link), "short", T0))).toContain("at least 10");
    const { session } = await acceptInvite(KEY, tokenOf(link), "RameshDesk2026", T0);
    expect((await requireActor(KEY, session, T0)).actor).toMatchObject({ kind: "staff", name: "Ramesh Kumar" });
    expect(await outcome(acceptInvite(KEY, tokenOf(link), "AnotherOne2026", T0))).toContain(
      "expired or was already used",
    );

    const status = await ownerStatus(KEY, session, T0);
    expect(status).toMatchObject({ loggedIn: true, me: { kind: "staff", name: "Ramesh Kumar" } });
    expect(status.staff).toEqual([{ id: member.id, name: "Ramesh Kumar" }]);
    expect(await outcome(login(KEY, member.id, "wrong-password-1", T0))).toMatch(/^invalid: Wrong password/);
    const again = await login(KEY, member.id, "RameshDesk2026", at(5));
    expect(again.name).toBe("Ramesh Kumar");
    expect((await staffList(KEY, OWNER, at(6)))[0]).toMatchObject({
      status: "active",
      lastLoginAt: at(5).toISOString(),
    });

    // names must be clear: no duplicates (any case), not "owner"
    expect(await outcome(staffAdd(KEY, OWNER, "ramesh kumar", T0))).toContain("already on the list");
    expect(await outcome(staffAdd(KEY, OWNER, "Owner", T0))).toContain("another name");
    expect(await outcome(staffAdd(KEY, OWNER, "R", T0))).toContain("2–40");
  });

  it("invite links expire after 24 hours", async () => {
    const { link } = await staffAdd(KEY, OWNER, "Late Joiner", T0);
    expect(await outcome(acceptInvite(KEY, tokenOf(link), "LateDesk2026", at(24 * 60 + 1)))).toContain("expired");
  });

  it("only the owner manages staff and sees everyone's activity", async () => {
    const r = await hire("Ramesh");
    for (const p of [
      staffAdd(KEY, r.session, "Sneaky", T0),
      staffList(KEY, r.session, T0),
      staffInvite(KEY, r.session, r.id, T0),
      staffRemove(KEY, r.session, r.id, T0),
    ])
      expect(await outcome(p)).toBe("invalid: Only the owner can do that.");
  });

  it("removing a receptionist logs them out everywhere; a new invite resets a forgotten password", async () => {
    const r = await hire("Ramesh");
    const s = await hire("Sunita");
    // forgot password → new link; the old session stops, the new password works
    const { link } = await staffInvite(KEY, OWNER, s.id, T0);
    expect(await outcome(requireActor(KEY, s.session, T0))).toMatch(/^unauthorized/);
    await acceptInvite(KEY, tokenOf(link), "SunitaNew2026", T0);
    expect(await outcome(login(KEY, s.id, "SunitaNew2026", T0))).toBe("ok");

    await staffRemove(KEY, OWNER, r.id, T0);
    expect(await outcome(requireActor(KEY, r.session, T0))).toMatch(/^unauthorized/);
    expect(await outcome(login(KEY, r.id, r.password, T0))).toMatch(/^invalid/);
    expect((await ownerStatus(KEY, "", T0)).staff.map((x) => x.name)).toEqual(["Sunita"]);
    expect((await staffList(KEY, OWNER, T0)).find((x) => x.id === r.id)!.status).toBe("removed");
    // the name can be reused once removed
    expect(await outcome(staffAdd(KEY, OWNER, "Ramesh", T0))).toBe("ok");
  });

  it("receptionists book a site package at its price; only the owner changes prices, names a package or cancels", async () => {
    const r = await hire("Ramesh");
    expect(await outcome(createDeskBooking(desk({ price: 1500 }), r.session, T0))).toBe(
      "invalid: Only the owner can change the price.",
    );
    expect(
      await outcome(
        createDeskBooking(desk({ packageId: "custom", packageName: "Birthday party", price: 1999 }), r.session, T0),
      ),
    ).toBe("invalid: Only the owner can add a custom package.");
    sent.length = 0;
    const b = await createDeskBooking(desk({ lanes: 2, hours: 2, price: 1999 * 4 }), r.session, T0);
    expect(b).toMatchObject({ createdBy: "Ramesh", total: 7996, lanes: 2, hours: 2, canCancel: false });
    // the customer gets their confirmation; the owner's alert says who added it
    const owner = sent.find((m) => m.to.includes("owner@trix.test"))!;
    expect(owner.subject).toContain("New desk booking");
    expect(owner.text).toContain("New desk booking · added by Ramesh");
    expect(sent.find((m) => m.to === "walkin@example.com")!.subject).toContain("Lanes booked: Solo Shooter");

    // cancelling is the owner's alone (and needs the owner's password)
    expect(await outcome(cancelBooking({ key: KEY, bookingId: b.id, password: r.password }, r.session, T0))).toBe(
      "invalid: Only the owner can do that.",
    );
    expect(await outcome(cancelBooking({ key: KEY, bookingId: b.id, password: "OwnerDesk2026" }, r.session, T0))).toBe(
      "invalid: Only the owner can do that.",
    );
    expect((await ownerBookings(KEY, OWNER, T0)).find((x) => x.id === b.id)!.canCancel).toBe(true);
    expect(await outcome(createDeskBooking(desk({ start: "18:00", price: 1500 }), OWNER, T0))).toBe("ok");
  });

  it("counter payments name who took them; a receptionist can undo only their own, within 15 minutes", async () => {
    const r = await hire("Ramesh");
    const s = await hire("Sunita");
    const b1 = await createDeskBooking(desk({ start: "15:00" }), OWNER, T0); // ₹1,499 due
    const b2 = await createDeskBooking(desk({ start: "16:00" }), OWNER, T0);

    const paid = await collectBalance({ key: KEY, bookingId: b1.id, method: "cash" }, r.session, T0);
    expect(paid).toMatchObject({ due: 0, balanceMethod: "cash", balanceCollectedBy: "Ramesh", canUndo: true });
    // a second tap (another device) changes nothing
    const again = await collectBalance({ key: KEY, bookingId: b1.id, method: "online" }, s.session, at(1));
    expect(again).toMatchObject({ balanceMethod: "cash", balanceCollectedBy: "Ramesh", canUndo: false });

    // Sunita can't undo Ramesh's; Ramesh can within 15 minutes
    expect(await outcome(collectBalance({ key: KEY, bookingId: b1.id, method: null }, s.session, at(2)))).toContain(
      "Only the owner",
    );
    expect(await collectBalance({ key: KEY, bookingId: b1.id, method: null }, r.session, at(10))).toMatchObject({
      due: 1499,
      balanceCollectedBy: null,
    });

    // after 15 minutes only the owner can
    await collectBalance({ key: KEY, bookingId: b2.id, method: "online" }, r.session, at(20));
    const late = (await ownerBookings(KEY, r.session, at(36))).find((x) => x.id === b2.id)!;
    expect(late.canUndo).toBe(false);
    expect(await outcome(collectBalance({ key: KEY, bookingId: b2.id, method: null }, r.session, at(36)))).toContain(
      "more than 15 minutes",
    );
    expect((await ownerBookings(KEY, OWNER, at(36))).find((x) => x.id === b2.id)!.canUndo).toBe(true);
    expect(await outcome(collectBalance({ key: KEY, bookingId: b2.id, method: null }, OWNER, at(40)))).toBe("ok");
  });

  it("receptionists see 7 days of past bookings; the owner sees 60", async () => {
    const r = await hire("Ramesh");
    const d = await db();
    const old = (date: string) => ({
      id: randomUUID(),
      code: `TRX-${date.slice(8)}${date.slice(5, 7)}`.slice(0, 8),
      status: "confirmed" as const,
      packageId: "solo-shooter",
      people: 1,
      amount: 199_900,
      total: 199_900,
      date,
      start: "15:00",
      end: "16:00",
      name: `Past ${date}`,
      phone: "9876543210",
      email: "p@x.com",
      holdExpiresAt: T0,
      provider: "razorpay" as const,
    });
    await d.insert(bookings).values([old("2026-11-26"), old("2026-11-20"), old("2026-10-10")]);
    const seen = async (session: string) => (await ownerBookings(KEY, session, T0)).map((b) => b.name).sort();
    expect(await seen(r.session)).toEqual(["Past 2026-11-26"]); // 5 days ago; 11 days ago is hidden
    expect(await seen(OWNER)).toEqual(["Past 2026-10-10", "Past 2026-11-20", "Past 2026-11-26"]);
  });

  it("the owner sees who did what: money by cash / online (net of undos), desk bookings, logins", async () => {
    const r = await hire("Ramesh");
    const s = await hire("Sunita");
    const a = await createDeskBooking(desk({ start: "13:00", paid: 500, paidVia: "cash" }), r.session, at(1));
    const b = await createDeskBooking(desk({ start: "14:00", paid: 0, paidVia: null }), s.session, at(2));
    await collectBalance({ key: KEY, bookingId: a.id, method: "online" }, r.session, at(3)); // +1,499 online
    await collectBalance({ key: KEY, bookingId: b.id, method: "cash" }, s.session, at(4)); // +1,999 cash
    await collectBalance({ key: KEY, bookingId: b.id, method: null }, s.session, at(5)); // undo
    await collectBalance({ key: KEY, bookingId: b.id, method: "cash" }, s.session, at(6)); // +1,999 cash again

    const all = await ownerActivity(KEY, OWNER, { days: 1 }, at(10));
    const by = Object.fromEntries(all.summary.map((x) => [x.name, x]));
    expect(by.Ramesh).toMatchObject({ cash: 500, online: 1499, bookingsAdded: 1, undos: 0 });
    expect(by.Sunita).toMatchObject({ cash: 1999, online: 0, bookingsAdded: 1, undos: 1 });
    expect(all.entries[0]).toMatchObject({ actorName: "Sunita", action: "collect", amount: 1999, method: "cash" });
    expect(all.entries.some((e) => e.action === "staff_added" && e.detail === "Ramesh")).toBe(true);
    expect(all.entries.filter((e) => e.action === "login").map((e) => e.actorName)).toEqual(
      expect.arrayContaining(["Ramesh", "Sunita"]),
    );
    // one person only
    const onlyR = await ownerActivity(KEY, OWNER, { days: 7, actor: r.id }, at(10));
    expect(new Set(onlyR.entries.map((e) => e.actorName))).toEqual(new Set(["Ramesh"]));
    // a receptionist sees just their own day, whatever they ask for
    const mine = await ownerActivity(KEY, s.session, { days: 30, actor: r.id }, at(10));
    expect(new Set(mine.entries.map((e) => e.actorName))).toEqual(new Set(["Sunita"]));
    expect(mine.summary).toHaveLength(1);
  });

  it("a receptionist can change their own password; their other devices are logged out", async () => {
    const r = await hire("Ramesh");
    const other = (await login(KEY, r.id, r.password, T0)).session;
    expect(await outcome(ownerChange(KEY, r.session, "wrong-current-1", "RameshNew2026", T0))).toContain("isn't right");
    const { session } = await ownerChange(KEY, r.session, r.password, "RameshNew2026", T0);
    expect(await outcome(requireActor(KEY, other, T0))).toMatch(/^unauthorized/);
    expect((await requireActor(KEY, session, T0)).actor.name).toBe("Ramesh");
    // the owner's login is untouched
    expect((await requireActor(KEY, OWNER, T0)).actor.kind).toBe("owner");
  });
});

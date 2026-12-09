import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte } from "drizzle-orm";
import { addDays, istNow } from "@/lib/booking/slots";
import { db } from "./db";
import { activity, type ActivityRow } from "./db/schema";

/**
 * The owner page's log: who took money (and undid it), who added desk bookings, who
 * logged in, staff changes. Written alongside each action; read on the owner's Activity
 * tab (everyone) and by a receptionist for their own day.
 */
export async function logActivity(
  entry: Omit<typeof activity.$inferInsert, "id" | "at">,
  now = new Date(),
): Promise<void> {
  await (await db()).insert(activity).values({ id: randomUUID(), at: now, ...entry });
}

export type ActivityEntry = {
  at: string;
  actorId: string;
  actorName: string;
  action: ActivityRow["action"];
  bookingCode: string | null;
  /** Rupees. */
  amount: number | null;
  method: string | null;
  detail: string | null;
};

export type ActivitySummary = {
  actorId: string;
  name: string;
  /** Rupees taken (net of undos), split by how. */
  cash: number;
  online: number;
  bookingsAdded: number;
  undos: number;
  lastAt: string | null;
};

/** IST midnight `days - 1` days ago, as an instant ("today" = 1). */
export function sinceDays(days: number, now = new Date()) {
  const first = addDays(istNow(now).date, -(days - 1));
  return new Date(`${first}T00:00:00+05:30`);
}

/**
 * The log from `since`, newest first, with a per-person summary: money in (cash / online,
 * minus undos), desk bookings added, undos. `actor` limits it to one person.
 */
export async function activityReport(
  names: Map<string, string>,
  since: Date,
  actor?: string,
): Promise<{ entries: ActivityEntry[]; summary: ActivitySummary[] }> {
  const rows = await (
    await db()
  )
    .select()
    .from(activity)
    .where(actor ? and(gte(activity.at, since), eq(activity.actor, actor)) : gte(activity.at, since))
    .orderBy(desc(activity.at))
    .limit(2000);

  const byActor = new Map<string, ActivitySummary>();
  const sum = (id: string) => {
    let s = byActor.get(id);
    if (!s) {
      s = {
        actorId: id,
        name: names.get(id) ?? "Removed staff",
        cash: 0,
        online: 0,
        bookingsAdded: 0,
        undos: 0,
        lastAt: null,
      };
      byActor.set(id, s);
    }
    return s;
  };
  for (const r of rows) {
    const s = sum(r.actor);
    s.lastAt ??= r.at.toISOString();
    const rupees = (r.amount ?? 0) / 100;
    const into = r.method === "cash" ? "cash" : r.method === "online" ? "online" : null;
    if ((r.action === "collect" || r.action === "desk_booking") && into) s[into] += rupees;
    if (r.action === "undo" && into) {
      s[into] -= rupees;
      s.undos++;
    }
    if (r.action === "desk_booking") s.bookingsAdded++;
  }

  return {
    entries: rows.map((r) => ({
      at: r.at.toISOString(),
      actorId: r.actor,
      actorName: names.get(r.actor) ?? "Removed staff",
      action: r.action,
      bookingCode: r.bookingCode,
      amount: r.amount === null ? null : r.amount / 100,
      method: r.method,
      detail: r.detail,
    })),
    summary: [...byActor.values()].sort((a, b) => b.cash + b.online - (a.cash + a.online)),
  };
}

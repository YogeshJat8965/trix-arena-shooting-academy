import type { BookingRow } from "../db/schema";

/** Paise still to be paid at the counter: the balance after an advance, until the owner records it. */
export const duePaise = (r: Pick<BookingRow, "total" | "amount" | "balanceCollectedAt">) =>
  r.balanceCollectedAt ? 0 : Math.max(0, r.total - r.amount);

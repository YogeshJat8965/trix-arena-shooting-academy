import "server-only";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { env } from "../env";
import * as schema from "./schema";

/**
 * One database handle per server process (kept on globalThis so dev reloads don't open
 * a second one). Production: Postgres (Neon) over `pg`, migrated at build time by
 * `npm run db:migrate`. Local: PGlite, an in-process Postgres stored in .data/pglite,
 * migrated on first use. Both speak the same SQL, including advisory locks.
 */
export type DB = NodePgDatabase<typeof schema>;

const g = globalThis as typeof globalThis & { __trixDb?: Promise<DB> };

export function db(): Promise<DB> {
  g.__trixDb ??= connect().catch((err) => {
    g.__trixDb = undefined; // let the next request retry
    throw err;
  });
  return g.__trixDb;
}

export const MIGRATIONS = path.join(process.cwd(), "drizzle");

async function connect(): Promise<DB> {
  const { databaseUrl, local, demo } = env();

  if (databaseUrl) {
    const [{ Pool }, { drizzle }] = await Promise.all([import("pg"), import("drizzle-orm/node-postgres")]);
    const pool = new Pool({ connectionString: databaseUrl, max: 5, idleTimeoutMillis: 10_000 });
    return drizzle(pool, { schema });
  }

  if (!local) throw new Error("DATABASE_URL is not set");

  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  // BOOKING_PGLITE_DIR=memory:// gives tests a throwaway database
  // demo deploys: in memory (serverless disks are read-only and nothing should be kept)
  const dir = demo ? "memory://" : process.env.BOOKING_PGLITE_DIR || path.join(process.cwd(), ".data", "pglite");
  if (!dir.includes("://")) await mkdir(dir, { recursive: true });
  const client = new PGlite(dir);
  const pdb = drizzle(client, { schema });
  await migrate(pdb, { migrationsFolder: MIGRATIONS });
  // Same query builder and results shape; only the driver differs.
  return pdb as unknown as DB;
}

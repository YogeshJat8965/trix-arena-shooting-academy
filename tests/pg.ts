import { db } from "@/server/db";

/**
 * With TEST_DATABASE_URL set, the database tests run against that real Postgres (true
 * parallel connections for the race tests) instead of in-memory PGlite. PGlite migrates
 * itself; a real Postgres is brought up to date here. Never point it at production:
 * the tests empty the tables.
 */
export async function migrateTestDb() {
  if (!process.env.TEST_DATABASE_URL) return;
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  await migrate(await db(), { migrationsFolder: "drizzle" });
}

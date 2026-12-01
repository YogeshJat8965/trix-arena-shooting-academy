// Applies ./drizzle migrations to DATABASE_URL (or NETLIFY_DB_URL / NETLIFY_DATABASE_URL on Netlify).
// Runs in the deploy build before `next build` (vercel.json). Locally PGlite migrates itself.
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
if (!url) {
  console.log("db:migrate: no DATABASE_URL, skipping (local runs use PGlite).");
  process.exit(0);
}

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("db:migrate: up to date.");
} finally {
  await pool.end();
}

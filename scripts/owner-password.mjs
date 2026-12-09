// Set the owner page password straight in the database, without the email link.
//
//   node scripts/owner-password.mjs           live: prints SQL for Neon → SQL Editor
//   node scripts/owner-password.mjs --local   this laptop: sets it in .data/pglite
//                                             (npm run owner:local; stop `npm run dev` first)
//
// Asks for the password (not shown while typing), checks it's strong, and makes a salted
// scrypt hash (the same format src/server/owner-auth.ts uses). Live: paste the printed
// statement into the database's SQL editor and run it. Local: it's written into the
// laptop's own database, so the same password works on localhost without touching the
// live site. The password itself never leaves this machine; only the hash is stored.
// Setting it this way also logs out every device that was logged in before.
import { createHash, randomBytes, scrypt } from "node:crypto";
import { existsSync, readFileSync, readdirSync, readlinkSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const LOCAL = process.argv.includes("--local");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function ask(question) {
  if (!process.stdin.isTTY) {
    // piped (tests): read the whole input
    return new Promise((resolve) => {
      let data = "";
      process.stdin.on("data", (c) => (data += c));
      process.stdin.on("end", () => resolve(data.replace(/\r?\n$/, "")));
    });
  }
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      // echo the question, hide what's typed
      if (s.startsWith(question)) process.stdout.write(question);
      else if (s.includes("\n")) process.stdout.write("\n");
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

const hash = (password) =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(password.normalize("NFKC"), salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`),
    );
  });

const password = await ask("New owner page password: ");
const problems = [];
if (password.length < 10) problems.push("use at least 10 characters");
if (password.length > 128) problems.push("use up to 128 characters");
if (!/[a-z]/i.test(password) || !/\d/.test(password)) problems.push("use both letters and numbers");
if (problems.length) {
  console.error(`\nNot strong enough: ${problems.join(", ")}.`);
  process.exit(1);
}
if (process.stdin.isTTY) {
  const again = await ask("Type it again: ");
  if (again !== password) {
    console.error("\nThe two don't match. Run it again.");
    process.exit(1);
  }
}

const h = await hash(password);
const statement = `INSERT INTO owner_auth (id, password_hash, version) VALUES ('owner', '${h}', 1)
ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash, version = owner_auth.version + 1, reset_sent_at = NULL, updated_at = now();`;

if (!LOCAL) {
  console.log(`
Run this in the database's SQL editor (Neon → SQL Editor), then log in on the owner page:

${statement}
`);
  process.exit(0);
}

// ---------------------------------------------------------------- --local: this laptop's database

/** KEY=value lines from the env files `next dev` reads (first one wins, like Next). */
function envFiles() {
  const out = {};
  for (const f of [".env.development.local", ".env.local", ".env.development", ".env"]) {
    const file = path.join(ROOT, f);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in out)) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return { ...out, ...process.env };
}

/** A `next dev` / `next start` running in this folder (Linux), which has the database open. */
function nextRunningHere() {
  if (!existsSync("/proc")) return false;
  for (const pid of readdirSync("/proc")) {
    if (!/^\d+$/.test(pid) || Number(pid) === process.pid) continue;
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
      if (!/next(-server| dev| start)/.test(cmd)) continue;
      if (readlinkSync(`/proc/${pid}/cwd`) === ROOT) return true;
    } catch {
      // gone, or not ours
    }
  }
  return false;
}

const e = envFiles();
if (e.DATABASE_URL || e.NETLIFY_DB_URL || e.NETLIFY_DATABASE_URL) {
  console.error("\nA DATABASE_URL is set in your env files, so localhost uses that database, not the laptop's.");
  console.error("Use the SQL way for it (run without --local), or remove DATABASE_URL to use the laptop's database.");
  process.exit(1);
}
const custom = e.BOOKING_PGLITE_DIR;
const dir = custom || path.join(ROOT, ".data", "pglite");
if (dir.includes("://")) {
  console.error(`\nBOOKING_PGLITE_DIR is ${dir}: nothing is kept there, so a password can't be set.`);
  process.exit(1);
}
if (!custom && nextRunningHere()) {
  console.error("\n`npm run dev` is running and has the laptop's database open.");
  console.error("Stop it first (Ctrl+C in its terminal), run this again, then start it again.");
  process.exit(1);
}

const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
  import("@electric-sql/pglite"),
  import("drizzle-orm/pglite"),
  import("drizzle-orm/pglite/migrator"),
]);
const client = new PGlite(dir);
try {
  // bring the laptop's database up to date first (new tables since it was made)
  await migrate(drizzle(client), { migrationsFolder: path.join(ROOT, "drizzle") });
  await client.exec(statement);
} finally {
  await client.close();
}

const key =
  e.OWNER_KEY?.trim() ||
  (e.BOOKING_SECRET ? createHash("sha256").update(`owner|${e.BOOKING_SECRET}`).digest("hex").slice(0, 24) : "local");
const port = e.PORT || "3000";
console.log(`
Done: the laptop's owner password is set (any device logged in on localhost before is logged out).

  1. npm run dev
  2. open http://localhost:${port}/owner/${key}
  3. "Who's logging in?" → Owner, and this password

Only this laptop changed. The live site and its database are untouched.
`);

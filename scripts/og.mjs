// Screenshots the share image composed at /styleguide/og into public/og.jpg (1200×630,
// JPEG so it stays well under WhatsApp's ~300 KB preview limit).
// Needs the site running: `npm run dev` (or start), then `npm run og [http://localhost:3000]`.
import path from "node:path";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const out = path.resolve(import.meta.dirname, "../public/og.jpg");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 760 }, deviceScaleFactor: 1 });
await page.goto(`${base}/styleguide/og`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800); // hole-punch animation
await page.locator("#og").screenshot({ path: out, type: "jpeg", quality: 86 });
await browser.close();
console.log(`og: ${out}`);

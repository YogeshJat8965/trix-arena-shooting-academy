// Visual QA: full-page screenshots of given routes at desktop and mobile widths.
// Usage: node scripts/shoot.mjs <baseUrl> <outDir> [/route ...] [--wait ms]
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

const [base = "http://localhost:3100", outDir = "screenshots", ...rest] = process.argv.slice(2);
const waitIdx = rest.indexOf("--wait");
const wait = waitIdx >= 0 ? Number(rest[waitIdx + 1]) : 3500;
const routes = rest.filter((r, i) => r.startsWith("/") && rest[i - 1] !== "--wait");
await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
];
for (const vp of viewports) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor ?? 1,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const route of routes.length ? routes : ["/"]) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(wait);
    const file = path.join(outDir, `${route === "/" ? "home" : route.slice(1).replace(/\//g, "_")}-${vp.name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log("✓", file);
  }
  if (errors.length) console.log(`console errors (${vp.name}):`, errors);
  await ctx.close();
}
await browser.close();

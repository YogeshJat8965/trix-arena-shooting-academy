// Renders the synthesised sounds (src/lib/sound/recipes.ts) to 16-bit WAV previews so
// they can be auditioned outside the browser. The site itself synthesises at runtime.
// Usage: node scripts/render-sounds.mjs [outDir]
import fs from "node:fs/promises";
import path from "node:path";
import { RECIPES } from "../src/lib/sound/recipes.ts";

const root = path.resolve(import.meta.dirname, "..");
const outDir = process.argv[2] ?? path.join(root, "assets-src/sound-previews");
await fs.mkdir(outDir, { recursive: true });
const SR = 44100;

function wav(samples, sr) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return buf;
}

for (const [name, recipe] of Object.entries(RECIPES)) {
  const s = recipe(SR);
  let peak = 0;
  let nan = 0;
  for (const v of s) {
    if (Number.isNaN(v)) nan++;
    peak = Math.max(peak, Math.abs(v));
  }
  await fs.writeFile(path.join(outDir, `${name}.wav`), wav(s, SR));
  console.log(`✓ ${name}.wav ${(s.length / SR).toFixed(2)}s peak ${peak.toFixed(2)}${nan ? ` NaN:${nan}` : ""}`);
}

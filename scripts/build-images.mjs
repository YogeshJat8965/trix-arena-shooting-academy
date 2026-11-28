// Builds the site's photos from scripts/photos.json:
//   download (Pexels CDN) → "Trix grade" → responsive AVIF + WebP → blur placeholder
//   → src/content/images.generated.json + CREDITS.md
// Swap a stand-in for a real Trix photo: drop a JPEG at assets-src/photos/<key>.jpg
// (or change the pexelsId) and run `npm run images -- --force`.
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const srcDir = path.join(root, "assets-src/photos");
const outDir = path.join(root, "public/images");
const manifestPath = path.join(root, "src/content/images.generated.json");
const WIDTHS = [480, 800, 1200, 1600, 2000];
const force = process.argv.includes("--force");

const photos = JSON.parse(await fs.readFile(path.join(root, "scripts/photos.json"), "utf8"));
await fs.mkdir(srcDir, { recursive: true });
await fs.mkdir(outDir, { recursive: true });

async function ensureSource({ key, pexelsId }) {
  const file = path.join(srcDir, `${key}.jpg`);
  if (existsSync(file)) return file;
  const url = `https://images.pexels.com/photos/${pexelsId}/pexels-photo-${pexelsId}.jpeg?auto=compress&cs=tinysrgb&w=2400`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed for ${key}: HTTP ${res.status}`);
  await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/**
 * Trix grade: one look for photos from many photographers.
 * Slight desaturation, firmer contrast, matte blacks, cool-blue shadows and warm
 * highlights (a quiet nod to Player Blue / Player Red). B&W photos become a subtle duotone.
 */
async function grade(file) {
  const { data, info } = await sharp(file).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 3) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    // desaturate 20%
    r = r + (L - r) * 0.2;
    g = g + (L - g) * 0.2;
    b = b + (L - b) * 0.2;
    // contrast around mid-grey, then lift blacks / soften whites (matte)
    const c = (x) => 0.024 + Math.min(1, Math.max(0, (x - 0.5) * 1.12 + 0.5)) * 0.962;
    r = c(r);
    g = c(g);
    b = c(b);
    // split tone
    const ws = (1 - L) * (1 - L);
    const wh = L * L;
    r += -0.016 * ws + 0.034 * wh;
    g += 0.004 * ws + 0.008 * wh;
    b += 0.048 * ws - 0.03 * wh;
    out[i] = Math.round(Math.min(1, Math.max(0, r)) * 255);
    out[i + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
    out[i + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
  }
  return { buf: out, width: info.width, height: info.height };
}

const manifest = {};
for (const photo of photos) {
  const file = await ensureSource(photo);
  const { buf, width, height } = await grade(file);
  const raw = { raw: { width, height, channels: 3 } };
  const widths = WIDTHS.filter((w) => w <= width);
  if (!widths.length) widths.push(width);
  for (const w of widths) {
    const avif = path.join(outDir, `${photo.key}-${w}.avif`);
    const webp = path.join(outDir, `${photo.key}-${w}.webp`);
    if (force || !existsSync(avif))
      await sharp(buf, raw).resize({ width: w }).avif({ quality: 50, effort: 4 }).toFile(avif);
    if (force || !existsSync(webp)) await sharp(buf, raw).resize({ width: w }).webp({ quality: 74 }).toFile(webp);
  }
  const lqip = await sharp(buf, raw).resize({ width: 24 }).webp({ quality: 40 }).toBuffer();
  manifest[photo.key] = {
    width,
    height,
    widths,
    alt: photo.alt,
    focus: photo.focus,
    lqip: `data:image/webp;base64,${lqip.toString("base64")}`,
    credit: `https://www.pexels.com/photo/${photo.pexelsId}/`,
  };
  console.log(`✓ ${photo.key} ${width}×${height} (${widths.join(", ")})`);
}
await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const credits = [
  "# Photo credits",
  "",
  "Stand-in photographs from [Pexels](https://www.pexels.com), used under the [Pexels License](https://www.pexels.com/license/) (free to use and modify, attribution not required). Each link opens the original photo and its photographer.",
  "",
  "These are placeholders until Trix Arena's own range photos are available. To swap one, put a JPEG at `assets-src/photos/<key>.jpg` and run `npm run images -- --force`.",
  "",
  "| Key | Used for | Pexels photo |",
  "|---|---|---|",
  ...photos.map((p) => `| \`${p.key}\` | ${p.role} | [${p.pexelsId}](https://www.pexels.com/photo/${p.pexelsId}/) |`),
  "",
  "Logo: rebuilt from the client's file (`assets-src/client/logo.jpeg`) by `scripts/trace-logo.mjs`.",
  "Gun illustrations: drawn by hand from the client's posters (`src/components/brand/gun-drawings.tsx`).",
  "Montserrat (badge lettering): SIL Open Font License, `assets-src/fonts/Montserrat-OFL.txt`.",
  "",
];
await fs.writeFile(path.join(root, "CREDITS.md"), credits.join("\n"));
console.log(`done: ${photos.length} photos`);

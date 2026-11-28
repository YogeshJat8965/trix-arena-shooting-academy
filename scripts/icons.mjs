// Favicon + home-screen icons from the traced logo (run after `npm run logo`).
//   src/app/favicon.ico            16/32/48 px, from the simplified tab mark (icon.svg)
//   public/icons/icon-192|512.png  badge on a rounded ink tile (web app manifest)
//   public/icons/icon-maskable-512.png  full-bleed tile, badge inside the safe zone
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const mark = await fs.readFile(path.join(root, "src/app/icon.svg"));
const badge = await fs.readFile(path.join(root, "public/brand/badge.svg"));
const outDir = path.join(root, "public/icons");
await fs.mkdir(outDir, { recursive: true });

// ICO = a tiny directory of PNGs (supported by every browser that still asks for one)
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => sharp(mark, { density: 300 }).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt8(0, e + 2);
  header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
await fs.writeFile(path.join(root, "src/app/favicon.ico"), Buffer.concat([header, ...pngs]));

async function tile(size, { radius, art }) {
  const bg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#111113"/></svg>`,
  );
  const a = await sharp(badge, { density: 400 })
    .resize(Math.round(size * art))
    .png()
    .toBuffer();
  return sharp(bg)
    .composite([{ input: a, gravity: "center" }])
    .png();
}
await (await tile(192, { radius: 42, art: 0.86 })).toFile(path.join(outDir, "icon-192.png"));
await (await tile(512, { radius: 112, art: 0.86 })).toFile(path.join(outDir, "icon-512.png"));
await (await tile(512, { radius: 0, art: 0.66 })).toFile(path.join(outDir, "icon-maskable-512.png"));
console.log("icons: favicon.ico (16/32/48), icon-192, icon-512, icon-maskable-512");

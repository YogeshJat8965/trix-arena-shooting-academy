// Rebuilds the Trix Arena logo as clean vectors from the client's 3D-mockup JPEG
// (assets-src/client/logo.jpeg).
//
//  - Rings and crosshair ticks are redrawn as perfect concentric circles and lines.
//    The source is an AI render, so its rings are slightly elliptical and off-centre.
//  - Circular text is re-set in Montserrat Bold along true arcs (opentype.js).
//  - The crossed rifles are traced (potrace). One rifle is rebuilt from the left half of
//    the source and mirrored, so the emblem is perfectly symmetric and each rifle exists
//    as its own shape for the crossing animation.
//  - The TRIX wordmark is traced as-is (custom letterforms).
//
// Output: src/components/brand/logo-data.ts and public/brand/*.svg
// Usage:  node scripts/trace-logo.mjs [--debug <dir>]
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import potrace from "potrace";
import opentype from "opentype.js";

const root = path.resolve(import.meta.dirname, "..");
const SRC = path.join(root, "assets-src/client/logo.jpeg");
const FONT = path.join(root, "assets-src/fonts/Montserrat-Bold.ttf");
const debugIdx = process.argv.indexOf("--debug");
const DEBUG = debugIdx > 0 ? process.argv[debugIdx + 1] : null;
if (DEBUG) await fs.mkdir(DEBUG, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Load + aspect correction. The outer ring measures 490 px wide vs 466 px tall in
//    the source, i.e. the render is squashed; stretch Y so the ring is a circle.
// ---------------------------------------------------------------------------
const meta = await sharp(SRC).metadata();
const W = meta.width;
const H = Math.round(meta.height * 1.0516);
const { data } = await sharp(SRC)
  .resize(W, H, { fit: "fill", kernel: "lanczos3" })
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const N = W * H;
const value = new Uint8Array(N);
for (let i = 0; i < N; i++) value[i] = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
const maskAt = (t) => {
  const m = new Uint8Array(N);
  for (let i = 0; i < N; i++) m[i] = value[i] > t ? 1 : 0;
  return m;
};

// Measured on the corrected image (see PLAN.md / Phase 1 notes).
const SOURCE_RINGS = [
  { x0: 739.84, y0: 624.53, rx: 285.95, ry: 265.66, w: 15.9 },
  { x0: 740.45, y0: 627.94, rx: 344.69, ry: 320.13, w: 18.9 },
];
const AXIS_X = 740; // mirror axis of the crossed rifles

// ---------------------------------------------------------------------------
// 2. Isolate the rifles: erase rings + ticks, bridge the gaps the rings leave in the
//    rifles, keep only the large connected shapes.
// ---------------------------------------------------------------------------
function isolateRifles() {
  const M = maskAt(55);
  const R = M.slice();
  const band = (g, x, y) => (Math.hypot((x - g.x0) / g.rx, (y - g.y0) / g.ry) - 1) * ((g.rx + g.ry) / 2);
  const erased = new Uint8Array(N);
  const HALF = (g) => g.w / 2 + 12;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!M[i]) continue;
      for (const g of SOURCE_RINGS)
        if (Math.abs(band(g, x, y)) <= HALF(g)) {
          R[i] = 0;
          erased[i] = 1;
        }
    }
  const on = (x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    return x >= 0 && y >= 0 && x < W && y < H && R[y * W + x] === 1;
  };
  const fill = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!erased[i]) continue;
      for (const g of SOURCE_RINGS) {
        const d = band(g, x, y);
        if (Math.abs(d) > HALF(g)) continue;
        const gx = (x - g.x0) / (g.rx * g.rx);
        const gy = (y - g.y0) / (g.ry * g.ry);
        const len = Math.hypot(gx, gy);
        const nx = gx / len;
        const ny = gy / len;
        const out = HALF(g) - d + 2;
        const inn = HALF(g) + d + 2;
        if (on(x + nx * out, y + ny * out) && on(x - nx * inn, y - ny * inn)) fill.push(i);
      }
    }
  for (const i of fill) R[i] = 1;
  // crosshair ticks
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (y >= 600 && y <= 636 && ((x >= 395 && x <= 520) || (x >= 960 && x <= 1090))) R[y * W + x] = 0;
      if (x >= 726 && x <= 754 && ((y >= 280 && y <= 420) || (y >= 820 && y <= 960))) R[y * W + x] = 0;
    }
  // connected components
  const lab = new Int32Array(N);
  const stack = new Int32Array(N);
  const comps = [];
  let L = 0;
  for (let i = 0; i < N; i++) {
    if (!R[i] || lab[i]) continue;
    L++;
    let sp = 0;
    stack[sp++] = i;
    lab[i] = L;
    const c = { L, n: 0, x0: W, x1: 0, y0: H, y1: 0 };
    while (sp) {
      const p = stack[--sp];
      c.n++;
      const x = p % W;
      const y = (p / W) | 0;
      c.x0 = Math.min(c.x0, x);
      c.x1 = Math.max(c.x1, x);
      c.y0 = Math.min(c.y0, y);
      c.y1 = Math.max(c.y1, y);
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= N || Math.abs((q % W) - x) > 1) continue;
        if (R[q] && !lab[q]) {
          lab[q] = L;
          stack[sp++] = q;
        }
      }
    }
    comps.push(c);
  }
  const inEmblem = (c) => c.x0 >= 370 && c.x1 <= 1110 && c.y0 >= 280 && c.y1 <= 905;
  const big = new Set(comps.filter((c) => c.n > 20000 && inEmblem(c)).map((c) => c.L));
  const near = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!big.has(lab[y * W + x])) continue;
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H) near[yy * W + xx] = 1;
        }
    }
  const size = new Map(comps.map((c) => [c.L, c.n]));
  const keep = new Set(big);
  for (let i = 0; i < N; i++) if (lab[i] && near[i] && size.get(lab[i]) >= 30) keep.add(lab[i]);
  const out = new Uint8Array(N);
  for (let i = 0; i < N; i++) out[i] = keep.has(lab[i]) ? 1 : 0;
  return out;
}

// Fit the upper-left barrel (belongs to the right-hand rifle) to find the crossing point.
function fitBarrelAxis(mask) {
  let sx = 0,
    sy = 0,
    n = 0;
  const pts = [];
  for (let y = 380; y < 600; y++)
    for (let x = 430; x < 690; x++) {
      if (!mask[y * W + x]) continue;
      const a = (Math.atan2(y - 622, x - AXIS_X) * 180) / Math.PI + 360;
      const ang = a % 360;
      if (ang < 198 || ang > 222) continue;
      pts.push([x, y]);
      sx += x;
      sy += y;
      n++;
    }
  const mx = sx / n;
  const my = sy / n;
  let cxx = 0,
    cxy = 0,
    cyy = 0;
  for (const [x, y] of pts) {
    cxx += (x - mx) ** 2;
    cxy += (x - mx) * (y - my);
    cyy += (y - my) ** 2;
  }
  const theta = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let ux = Math.cos(theta);
  let uy = Math.sin(theta);
  if (ux > 0) {
    ux = -ux;
    uy = -uy;
  } // point to upper-left
  const yc = my + ((AXIS_X - mx) * uy) / ux;
  return { cx: AXIS_X, cy: yc, ux, uy, angle: (theta * 180) / Math.PI };
}

// Split the left half into "left rifle" parts vs "right rifle barrel" by nearest axis,
// then build one complete rifle: its own left-half parts + the mirrored barrel.
// Inside the crossing disc the two bodies overlap in the source, so the rifle body is
// re-synthesised there as a solid band whose profile blends the receiver side into the
// barrel side. The top rifle covers most of it anyway.
const CROSS_R = 75;
function buildRifle(mask, axis) {
  const { cx, cy, ux, uy } = axis;
  const d2 = (x, y) => Math.abs((x - cx) * uy - (y - cy) * ux); // upper-left barrel axis
  const d1 = (x, y) => Math.abs((x - cx) * uy + (y - cy) * ux); // mirrored axis (lower-left)
  const inDisc = (x, y) => Math.hypot(x - cx, y - cy) < CROSS_R;
  const P1 = new Uint8Array(N);
  const P2 = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x <= cx + 1; x++) {
      const i = y * W + x;
      if (!mask[i] || inDisc(x, y)) continue;
      if (d1(x, y) <= d2(x, y)) P1[i] = 1;
      else P2[i] = 1;
    }
  const rifle = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x <= cx && P1[i]) rifle[i] = 1;
      const mx = Math.round(2 * cx - x);
      if (x >= cx && mx >= 0 && mx < W && P2[y * W + mx]) rifle[i] = 1;
    }
  // rifle axis frame: e = toward its muzzle (upper-right), n = normal (lower-right)
  const ex = -ux;
  const ey = uy;
  const nx = -ey;
  const ny = ex;
  const T = (x, y) => (x - cx) * ex + (y - cy) * ey;
  const O = (x, y) => (x - cx) * nx + (y - cy) * ny;
  const profile = (t0, t1) => {
    const os = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!rifle[y * W + x]) continue;
        const t = T(x, y);
        if (t >= t0 && t <= t1 && Math.abs(O(x, y)) < 45) os.push(O(x, y));
      }
    os.sort((a, b) => a - b);
    return [os[Math.floor(os.length * 0.02)], os[Math.floor(os.length * 0.98)]];
  };
  const [lmin, lmax] = profile(-CROSS_R - 25, -CROSS_R);
  const [rmin, rmax] = profile(CROSS_R, CROSS_R + 25);
  console.log(
    "crossing band: receiver",
    lmin.toFixed(1),
    lmax.toFixed(1),
    "| barrel",
    rmin.toFixed(1),
    rmax.toFixed(1),
  );
  for (let y = Math.floor(cy - CROSS_R); y <= cy + CROSS_R; y++)
    for (let x = Math.floor(cx - CROSS_R); x <= cx + CROSS_R; x++) {
      if (!inDisc(x, y)) continue;
      const t = T(x, y);
      const f = Math.min(1, Math.max(0, (t + CROSS_R) / (2 * CROSS_R)));
      const o = O(x, y);
      if (o >= lmin + (rmin - lmin) * f && o <= lmax + (rmax - lmax) * f) rifle[y * W + x] = 1;
    }
  return rifle;
}

// ---------------------------------------------------------------------------
// 3. Tracing helpers
// ---------------------------------------------------------------------------
async function maskPng(mask, box) {
  const buf = Buffer.alloc(box.w * box.h);
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const sx = x + box.x;
      const sy = y + box.y;
      const inside = sx >= 0 && sy >= 0 && sx < W && sy < H && mask[sy * W + sx];
      buf[y * box.w + x] = inside ? 0 : 255; // potrace traces dark on light
    }
  return sharp(buf, { raw: { width: box.w, height: box.h, channels: 1 } })
    .png()
    .toBuffer();
}
function trace(png, opts) {
  return new Promise((resolve, reject) => {
    const p = new potrace.Potrace(opts);
    p.loadImage(png, (err) => {
      if (err) return reject(err);
      const tag = p.getPathTag();
      resolve(/ d="([^"]+)"/.exec(tag)[1]);
    });
  });
}
function bbox(mask) {
  let x0 = W,
    x1 = 0,
    y0 = H,
    y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (mask[y * W + x]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return { x0, y0, x1, y1 };
}
// translate a potrace path (absolute coords, M/L/C only) by dx, dy and round
function shiftPath(d, dx, dy) {
  let k = 0;
  return d
    .replace(/-?\d+(\.\d+)?/g, (n) => {
      const v = parseFloat(n) + (k++ % 2 === 0 ? dx : dy);
      return String(Math.round(v * 10) / 10);
    })
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// 4. Run
// ---------------------------------------------------------------------------
const riflesMask = isolateRifles();
const axis = fitBarrelAxis(riflesMask);
console.log("crossing", axis.cx, axis.cy.toFixed(2), "barrel angle", axis.angle.toFixed(2));
const rifle = buildRifle(riflesMask, axis);

// No morphological smoothing: the hairline between barrel and air cylinder is what makes
// it read as a precision rifle. turdSize drops the tiny specks instead.
const rb = bbox(rifle);
const PAD = 4;
const rifleBox = { x: rb.x0 - PAD, y: rb.y0 - PAD, w: rb.x1 - rb.x0 + PAD * 2, h: rb.y1 - rb.y0 + PAD * 2 };
const rifleD = await trace(await maskPng(rifle, rifleBox), {
  turdSize: 45,
  alphaMax: 0.9,
  optTolerance: 0.35,
  threshold: 128,
});
// Badge coordinate system: 1000 x 1000, crossing point at (500, 500), 1 unit = 1 source px.
const OX = 500 - axis.cx;
const OY = 500 - axis.cy;
const rifleLeft = shiftPath(rifleD, rifleBox.x + OX, rifleBox.y + OY);
// mirror about x = 500 (badge units): x -> 1000 - x
function mirrorPath(d) {
  let k = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => (k++ % 2 === 0 ? String(Math.round((1000 - parseFloat(n)) * 10) / 10) : n));
}
const rifleRight = mirrorPath(rifleLeft);
// bounding box of both rifles (control points included, so slightly generous)
const riflesBox = (() => {
  const nums = (rifleLeft + " " + rifleRight).match(/-?\d+(\.\d+)?/g).map(Number);
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (let i = 0; i < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]);
    x1 = Math.max(x1, nums[i]);
    y0 = Math.min(y0, nums[i + 1]);
    y1 = Math.max(y1, nums[i + 1]);
  }
  return [Math.floor(x0), Math.floor(y0), Math.ceil(x1 - x0), Math.ceil(y1 - y0)];
})();

// Wordmark
const wordMask = maskAt(90);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y < 1180 || y > 1460) wordMask[y * W + x] = 0;
const wb = bbox(wordMask);
const wordBox = { x: wb.x0 - PAD, y: wb.y0 - PAD, w: wb.x1 - wb.x0 + PAD * 2, h: wb.y1 - wb.y0 + PAD * 2 };
const wordD = await trace(await maskPng(wordMask, wordBox), {
  turdSize: 60,
  alphaMax: 0.55,
  optTolerance: 0.25,
  threshold: 128,
});
const wordW = wb.x1 - wb.x0;
const wordH = wb.y1 - wb.y0;
const wordmark = shiftPath(wordD, wordBox.x - wb.x0, wordBox.y - wb.y0);

// Circular text
const fontBuf = await fs.readFile(FONT);
const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength));
const CAP = 75; // cap height in source px
const FONT_SIZE = CAP / 0.7;
const R_TOP_BASE = 366;
const R_BOTTOM_BASE = 441;
const R_MID = (R_TOP_BASE + R_BOTTOM_BASE) / 2;
function arcText(text, { centerDeg, spanDeg, baseR, bottom }) {
  const glyphs = font.stringToGlyphs(text);
  const scale = FONT_SIZE / font.unitsPerEm;
  const adv = glyphs.map((g, i) => {
    let a = g.advanceWidth * scale;
    if (i < glyphs.length - 1) a += font.getKerningValue(g, glyphs[i + 1]) * scale;
    return a;
  });
  const natural = adv.reduce((s, a) => s + a, 0);
  const target = (spanDeg * Math.PI * R_MID) / 180;
  const tracking = (target - natural) / (glyphs.length - 1);
  const dir = bottom ? -1 : 1;
  const start = ((centerDeg - (dir * spanDeg) / 2) * Math.PI) / 180;
  let s = 0;
  const parts = [];
  glyphs.forEach((g, i) => {
    const w = g.advanceWidth * scale;
    const mid = s + w / 2;
    const theta = start + (dir * mid) / R_MID;
    const rot = bottom ? theta - Math.PI / 2 : theta + Math.PI / 2;
    const px = 500 + baseR * Math.cos(theta);
    const py = 500 + baseR * Math.sin(theta);
    const gp = g.getPath(-w / 2, 0, FONT_SIZE);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const T = (x, y) => [px + x * cos - y * sin, py + x * sin + y * cos];
    const f = (v) => Math.round(v * 100) / 100;
    let d = "";
    for (const c of gp.commands) {
      if (c.type === "M" || c.type === "L") {
        const [x, y] = T(c.x, c.y);
        d += `${c.type}${f(x)} ${f(y)}`;
      } else if (c.type === "Q") {
        const [x1, y1] = T(c.x1, c.y1);
        const [x, y] = T(c.x, c.y);
        d += `Q${f(x1)} ${f(y1)} ${f(x)} ${f(y)}`;
      } else if (c.type === "C") {
        const [x1, y1] = T(c.x1, c.y1);
        const [x2, y2] = T(c.x2, c.y2);
        const [x, y] = T(c.x, c.y);
        d += `C${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)} ${f(x)} ${f(y)}`;
      } else if (c.type === "Z") d += "Z";
    }
    if (d) parts.push(d);
    s += adv[i] + tracking;
  });
  return parts;
}
const topText = arcText("TRIX ARENA", { centerDeg: 270, spanDeg: 88, baseR: R_TOP_BASE, bottom: false });
const bottomText = arcText("SHOOTING ACADEMY", { centerDeg: 90, spanDeg: 150, baseR: R_BOTTOM_BASE, bottom: true });

// Geometry (badge units)
const geometry = {
  outerRing: { r: 477, stroke: 26 },
  ringB: { r: 333, stroke: 19 },
  ringA: { r: 276, stroke: 15 },
  ticks: { inner: 212, outer: 344, stroke: 16 },
};
const gradient = [
  [0, "#2CC8F9"],
  [0.4, "#4BC0F0"],
  [0.5, "#C4A7C8"],
  [0.6, "#F2716B"],
  [1, "#FB4A40"],
];

// ---------------------------------------------------------------------------
// 5. Write the TS module + standalone SVGs
// ---------------------------------------------------------------------------
const ts = `// GENERATED by scripts/trace-logo.mjs. Do not edit by hand.
// Badge units: 1000 x 1000, centre (500, 500). Wordmark units: ${wordW} x ${wordH}.
export const BADGE = ${JSON.stringify(geometry, null, 2)} as const;

export const BRAND_GRADIENT = ${JSON.stringify(gradient)} as const;

/** Rifle with its stock bottom-left, muzzle top-right. Drawn underneath. Fill-rule: evenodd. */
export const RIFLE_LEFT = ${JSON.stringify(rifleLeft)};

/** Mirror of RIFLE_LEFT (stock bottom-right). Drawn on top. Fill-rule: evenodd. */
export const RIFLE_RIGHT = ${JSON.stringify(rifleRight)};

/** viewBox (badge units) that tightly frames both rifles: x y w h */
export const RIFLES_VIEWBOX = ${JSON.stringify(riflesBox)} as const;

/** "TRIX ARENA" glyphs set on the upper arc, one path per glyph (for stagger animation). */
export const TEXT_TOP = ${JSON.stringify(topText)} as const;

/** "SHOOTING ACADEMY" glyphs set on the lower arc, one path per glyph. */
export const TEXT_BOTTOM = ${JSON.stringify(bottomText)} as const;

export const WORDMARK = { width: ${wordW}, height: ${wordH}, d: ${JSON.stringify(wordmark)} } as const;
`;
await fs.mkdir(path.join(root, "src/components/brand"), { recursive: true });
await fs.writeFile(path.join(root, "src/components/brand/logo-data.ts"), ts);

// Standalone SVG builders
const stops = (id, x1, x2) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0">${gradient
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join("")}</linearGradient>`;
const ticksD = (() => {
  const { inner, outer } = geometry.ticks;
  return `M500 ${500 - outer}V${500 - inner}M500 ${500 + inner}V${500 + outer}M${500 - outer} 500H${500 - inner}M${500 + inner} 500H${500 + outer}`;
})();
function badgeSvg(fill, { size = 1000 } = {}) {
  const paint = fill === "gradient" ? "url(#g)" : fill;
  const g = geometry;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="${size}" height="${size}">
<defs>${fill === "gradient" ? stops("g", 10, 990) : ""}
<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/><path d="${rifleRight}" fill="#000" fill-rule="evenodd" stroke="#000" stroke-width="10" stroke-linejoin="round"/></mask></defs>
<g fill="none" stroke="${paint}">
<circle cx="500" cy="500" r="${g.outerRing.r}" stroke-width="${g.outerRing.stroke}"/>
<circle cx="500" cy="500" r="${g.ringB.r}" stroke-width="${g.ringB.stroke}"/>
<circle cx="500" cy="500" r="${g.ringA.r}" stroke-width="${g.ringA.stroke}"/>
<path d="${ticksD}" stroke-width="${g.ticks.stroke}"/>
</g>
<g fill="${paint}">
<path d="${rifleLeft}" fill-rule="evenodd" mask="url(#cut)"/>
<path d="${rifleRight}" fill-rule="evenodd"/>
<path d="${topText.join("")}"/>
<path d="${bottomText.join("")}"/>
</g>
</svg>`;
}
function wordmarkSvg(fill) {
  const paint = fill === "gradient" ? "url(#w)" : fill;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wordW} ${wordH}" width="${wordW}" height="${wordH}">
${fill === "gradient" ? `<defs>${stops("w", 0, wordW)}</defs>` : ""}<path d="${wordmark}" fill="${paint}" fill-rule="evenodd"/>
</svg>`;
}
const outDir = path.join(root, "public/brand");
await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(path.join(outDir, "badge.svg"), badgeSvg("gradient"));
await fs.writeFile(path.join(outDir, "badge-white.svg"), badgeSvg("#ECE8E1"));
await fs.writeFile(path.join(outDir, "badge-ink.svg"), badgeSvg("#111113"));
await fs.writeFile(path.join(outDir, "wordmark.svg"), wordmarkSvg("gradient"));
await fs.writeFile(path.join(outDir, "wordmark-white.svg"), wordmarkSvg("#ECE8E1"));

// App icons. Full badge for apple-icon; a simplified mark (rings + ticks + rifles, no
// text) for the browser tab, where text would be unreadable.
const appDir = path.join(root, "src/app");
async function iconPng(svg, s, file) {
  const art = await sharp(Buffer.from(svg))
    .resize(Math.round(s * 0.86))
    .png()
    .toBuffer();
  const bg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="${s}" height="${s}" rx="${Math.round(s * 0.22)}" fill="#111113"/></svg>`,
  );
  await sharp(bg)
    .composite([{ input: art, gravity: "center" }])
    .png()
    .toFile(path.join(appDir, file));
}
await iconPng(badgeSvg("gradient"), 180, "apple-icon.png");
const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
<defs>${stops("g", 60, 940)}<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/><path d="${rifleRight}" fill="#000" fill-rule="evenodd" stroke="#000" stroke-width="16"/></mask></defs>
<rect width="1000" height="1000" rx="220" fill="#111113"/>
<g fill="none" stroke="url(#g)"><circle cx="500" cy="500" r="420" stroke-width="56"/><path d="M500 40V200M500 800V960M40 500H200M800 500H960" stroke-width="56"/></g>
<g fill="url(#g)" transform="translate(500 500) scale(0.98) translate(-500 -500)"><path d="${rifleLeft}" fill-rule="evenodd" mask="url(#cut)"/><path d="${rifleRight}" fill-rule="evenodd"/></g>
</svg>`;
await fs.writeFile(path.join(appDir, "icon.svg"), markSvg);
// favicon.ico and the manifest icons come from scripts/icons.mjs (npm run icons)

if (DEBUG) {
  const save = (m, name) => {
    const b = Buffer.alloc(N);
    for (let i = 0; i < N; i++) b[i] = m[i] ? 255 : 0;
    return sharp(b, { raw: { width: W, height: H, channels: 1 } })
      .extract({ left: 360, top: 270, width: 760, height: 640 })
      .png()
      .toFile(path.join(DEBUG, name));
  };
  await save(riflesMask, "rifles-mask.png");
  await save(rifle, "rifle-one.png");
  await sharp(Buffer.from(badgeSvg("gradient")))
    .flatten({ background: "#111113" })
    .resize(900)
    .png()
    .toFile(path.join(DEBUG, "badge.png"));
  await sharp(Buffer.from(markSvg)).resize(256).png().toFile(path.join(DEBUG, "mark-256.png"));
  await sharp(Buffer.from(markSvg)).resize(32).png().toFile(path.join(DEBUG, "mark-32.png"));
  await sharp(Buffer.from(wordmarkSvg("gradient")))
    .flatten({ background: "#111113" })
    .resize(700)
    .png()
    .toFile(path.join(DEBUG, "wordmark.png"));
}
console.log("wordmark", wordW, "x", wordH, "| rifle path", rifleLeft.length, "chars");
console.log("done");

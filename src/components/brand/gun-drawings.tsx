import type { ReactNode } from "react";
import type { GunId } from "@/content/guns";

/**
 * Hand-drawn gun illustrations, side view, muzzle left. Each drawing is a list of
 * parts (painted back to front) in a small set of shared materials, plus:
 *   data-gun-body  the painted gun: materials, studio sheens, rim and bounce light
 *   data-gun-ink   cyan blueprint linework (outlines + panel lines), drawn on by GSAP
 *   axis           a dash-dot bore line off the muzzle, the spec-sheet tell
 * Coordinates are design units per gun; callouts in guns.ts are % of `box`.
 */

type Material =
  | "metal" // blued / anodised black steel
  | "black" // big black frames: a narrower top sheen so the whole part reads black
  | "steel" // stainless / bright silver
  | "steelDark" // brushed, shadowed steel (frames)
  | "gold"
  | "wood"
  | "poly" // matte polymer stock
  | "rubber"
  | "dark" // openings, slots
  | "knurl" // checkering overlay
  | "glassRed"
  | "glassBlue";

type Part = {
  d: string;
  m: Material;
  /** Outline for the ink layer: false = none, string = custom (open) path. */
  ink?: boolean | string;
  evenodd?: boolean;
};

type Drawing = {
  /** viewBox: [x, y, width, height] */
  box: readonly [number, number, number, number];
  parts: Part[];
  /** panel lines, serrations, grooves (ink layer, thinner) */
  lines: string[];
  /** white rim-light strokes on top edges */
  rims: string[];
  /** blue bounce light on lower edges */
  bounce: string[];
  /** soft reflections, each clipped to a part: [clip path, [cx, cy, rx, ry]] */
  sheens: [string, [number, number, number, number][]][];
  /** wood grain and other painted detail drawn under the rims */
  grain?: string[];
  axis: string;
  floor: [number, number, number];
};

export type GunDrawing = { box: Drawing["box"]; art: (id: string) => ReactNode };

/* ── materials ───────────────────────────────────────────────────────────────────── */

type Stops = readonly (readonly [number, string])[];
const GRADIENTS: Record<Exclude<Material, "dark" | "knurl">, Stops> = {
  // a hard specular band just under the top edge, falling off to near-black
  metal: [
    [0, "#59606b"],
    [0.16, "#8c939e"],
    [0.3, "#3a3f47"],
    [0.7, "#17191d"],
    [1, "#0b0c0e"],
  ],
  black: [
    [0, "#4a4f57"],
    [0.06, "#6a707a"],
    [0.14, "#26292e"],
    [0.6, "#141518"],
    [1, "#0a0a0c"],
  ],
  // chrome: bright band, dark horizon line, then the floor reflected back up
  steel: [
    [0, "#aab1bb"],
    [0.14, "#eef1f5"],
    [0.32, "#a2a9b3"],
    [0.55, "#5b616a"],
    [0.82, "#8d949e"],
    [1, "#3c4148"],
  ],
  steelDark: [
    [0, "#8d949e"],
    [0.18, "#c4c9d0"],
    [0.4, "#737a84"],
    [0.75, "#454a52"],
    [1, "#2a2e34"],
  ],
  gold: [
    [0, "#f7dd8a"],
    [0.3, "#d6a640"],
    [0.7, "#8e641a"],
    [1, "#5c3e0d"],
  ],
  wood: [
    [0, "#c7774a"],
    [0.35, "#9a4e2a"],
    [0.75, "#6a3018"],
    [1, "#4a200e"],
  ],
  poly: [
    [0, "#4a4e56"],
    [0.12, "#33363c"],
    [0.55, "#1c1d21"],
    [1, "#0c0d0f"],
  ],
  rubber: [
    [0, "#3a3c42"],
    [0.3, "#222327"],
    [1, "#0b0c0d"],
  ],
  glassRed: [
    [0, "#ff8a7a"],
    [0.5, "#c0261c"],
    [1, "#4a0a06"],
  ],
  glassBlue: [
    [0, "#9fe6ff"],
    [0.5, "#1c7fb0"],
    [1, "#08283a"],
  ],
};

function fill(m: Material, u: (n: string) => string) {
  if (m === "dark") return "#060607";
  return `url(#${u(m)})`;
}

/** SVG path for a circle, so screws and knobs can be parts too. */
const circ = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;

/** Evenly spaced vertical strokes (serrations, grooves). */
const ticks = (x0: number, x1: number, step: number, y0: number, y1: number) => {
  const out: string[] = [];
  for (let x = x0; x <= x1 + 0.01; x += step) out.push(`M${x} ${y0} L${x} ${y1}`);
  return out;
};
const rows = (y0: number, y1: number, step: number, x0: number, x1: number) => {
  const out: string[] = [];
  for (let y = y0; y <= y1 + 0.01; y += step) out.push(`M${x0} ${y} L${x1} ${y}`);
  return out;
};

function render(dw: Drawing, id: string) {
  const u = (n: string) => `${id}-${n}`;
  const k = dw.box[2] / 330; // checkering pitch scales with the drawing
  const [fx, fy, frx] = dw.floor;
  const outline = dw.parts.filter((p) => p.ink !== false);
  const used = new Set(dw.parts.map((p) => p.m));
  return (
    <>
      <defs>
        {/* only the materials this gun uses: keeps the page's DOM (and hydration) lean */}
        {Object.entries(GRADIENTS)
          .filter(([name]) => used.has(name as Material))
          .map(([name, stops]) => (
            <linearGradient key={name} id={u(name)} x1="0" x2="0" y1="0" y2="1">
              {stops.map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </linearGradient>
          ))}
        {used.has("knurl") && (
          <pattern id={u("knurl")} width={k} height={k} patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
            <path d={`M0 0V${k}M0 0H${k}`} stroke="#fff" strokeOpacity="0.08" strokeWidth={k * 0.25} />
          </pattern>
        )}
        <radialGradient id={u("floor")}>
          <stop offset="0" stopColor="#000" stopOpacity="0.7" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={u("sheen")}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {dw.sheens.map(([d], i) => (
          <clipPath key={i} id={u(`clip${i}`)}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>

      <ellipse cx={fx} cy={fy} rx={frx} ry={frx * 0.02 + 4} fill={`url(#${u("floor")})`} />

      <g data-gun-body>
        {dw.parts.map((p, i) => (
          <path key={i} d={p.d} fill={fill(p.m, u)} fillRule={p.evenodd ? "evenodd" : undefined} />
        ))}
        {dw.sheens.map(([, es], i) => (
          <g key={i} clipPath={`url(#${u(`clip${i}`)})`}>
            {es.map(([cx, cy, rx, ry]) => (
              <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${u("sheen")})`} />
            ))}
          </g>
        ))}
        {dw.grain && (
          <g fill="none" stroke="#2a0f04" strokeOpacity="0.45" strokeLinecap="round">
            {dw.grain.map((d) => (
              <path key={d} d={d} strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        )}
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity="0.42">
          {dw.rims.map((d) => (
            <path key={d} d={d} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <g fill="none" stroke="#24c5f9" strokeLinecap="round" strokeOpacity="0.3">
          {dw.bounce.map((d) => (
            <path key={d} d={d} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      </g>

      <g data-gun-ink fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        {outline.map((p, i) => (
          <path
            key={`o${i}`}
            d={typeof p.ink === "string" ? p.ink : p.d}
            strokeOpacity="0.8"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {dw.lines.map((d, i) => (
          <path key={`l${i}`} d={d} strokeOpacity="0.42" strokeWidth="0.75" vectorEffect="non-scaling-stroke" />
        ))}
      </g>

      <path
        d={dw.axis}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="0.8"
        strokeDasharray="10 3 1.5 3"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

/* ── Precihole NX100 · air rifle ─────────────────────────────────────────────────── */

const NX_STOCK =
  "M284 59 L650 54.5 C664 53 672 55 684 59 C700 63.5 712 64.5 728 62.5 C780 56 880 47 982 41.5 " +
  "L986 148.5 C930 141 840 126 772 117 C758 120 746 130 741 143 L713 143.5 " +
  "C712.5 131 703 119 688 112.5 L300 104.5 C291 104 286.5 97 285 88 Z";

const NX100: Drawing = {
  box: [-40, 20, 1042, 155],
  parts: [
    {
      m: "metal",
      evenodd: true,
      d:
        "M596 108 C596 128 610 136.5 628 136.5 C648 136.5 662 128 662 108 Z " +
        "M605 109 C605 122.5 614 128.5 628 128.5 C642 128.5 653 122.5 653 109 Z",
      ink:
        "M596 108 C596 128 610 136.5 628 136.5 C648 136.5 662 128 662 108 " +
        "M605 109 C605 122.5 614 128.5 628 128.5 C642 128.5 653 122.5 653 109",
    },
    { m: "metal", d: "M625 109 C625 117 622 123 614.5 127.5 L612 125.4 C617.5 121 619.5 115.5 619.5 109 Z" },
    { m: "poly", d: NX_STOCK },
    {
      m: "knurl",
      ink: false,
      d: "M700 104 C716 103 734 101 754 99 C762 108 766 116 766 119 C754 124 746 132 742 142 L716 142 C715 128 709 116 700 104 Z",
    },
    {
      m: "rubber",
      d: "M982 41.5 L994 40 Q998.5 39.6 998.6 44 L1000.5 145 Q1000.6 150 996 150 L986.5 150 L986 148.5 Z",
    },
    { m: "metal", d: "M30 49.5 L292 48.2 L292 63.8 L30 62.5 Z", ink: "M286 48.3 L39 49.4 M39 62.6 L286 63.7" },
    { m: "dark", ink: false, d: "M0 47.5 L5 46.5 L5 65.5 L0 64.5 Z" },
    { m: "metal", d: "M5 45 Q5 42 8 42 L36 42 Q39 42 39 45 L39 66 Q39 69 36 69 L8 69 Q5 69 5 66 Z" },
    { m: "metal", d: "M10 42 L13 32.5 Q13.6 30.5 16 30.5 L28 30.5 Q30.4 30.5 31 32.5 L34 42 Z" },
    {
      m: "metal",
      d: "M340 41.5 L646 40.5 Q655 40.5 658 46 L662 56 L340 59 Z",
      ink: "M340 41.5 L646 40.5 Q655 40.5 658 46 L662 56",
    },
    { m: "metal", d: "M286 44.5 Q286 40.5 290 40.5 L340 40.5 L340 67 L290 67 Q286 67 286 63 Z" },
    { m: "metal", d: "M342 41 L345 36 L380 36 L383 41 Z" },
    { m: "metal", d: "M349 36 L351.5 26 L359 26 L359 29.5 Q362 32.5 365 29.5 L365 26 L372.5 26 L375 36 Z" },
    {
      m: "dark",
      d: "M380 64 h19 a1.5 1.5 0 0 1 1.5 1.5 v10 a1.5 1.5 0 0 1 -1.5 1.5 h-19 a1.5 1.5 0 0 1 -1.5 -1.5 v-10 a1.5 1.5 0 0 1 1.5 -1.5 Z",
    },
    { m: "dark", ink: false, d: circ(300, 57, 3.6) },
    { m: "dark", ink: false, d: circ(560, 88, 2.6) },
  ],
  lines: [
    "M318 73 C400 72 480 74 566 78",
    "M330 92 C420 93 500 96 560 99",
    "M686 74 C752 66 860 58 976 52",
    "M780 104 C850 112 920 124 980 133",
    "M646 41 L646 57",
    "M313 41 L313 66",
    "M44 49.4 L44 62.6",
    circ(300, 57, 3.6),
    circ(560, 88, 2.6),
    "M988 52 L999 51.6",
    "M988.4 70 L999.4 69.6",
    "M988.8 88 L999.8 87.6",
    "M989.2 106 L1000 105.6",
    "M989.6 124 L1000.2 123.6",
  ],
  rims: [
    "M34 50.2 L290 49",
    "M344 42.6 L644 41.7",
    "M290 42.3 L338 42.3",
    "M734 64 C790 57.5 880 49 978 43.8",
    "M9 44 L35 44",
  ],
  bounce: ["M305 103.8 L686 111.6", "M776 117.8 C840 126 920 138.5 982 147", "M34 61.8 L290 62.9"],
  sheens: [
    [
      NX_STOCK,
      [
        [870, 66, 150, 22],
        [450, 72, 180, 12],
        [730, 126, 26, 16],
      ],
    ],
  ],
  axis: "M-40 56 L-4 56",
  floor: [560, 164, 470],
};

/* ── Mouser PT92 · pistol, black and gold ────────────────────────────────────────── */

const PT_FRAME =
  "M14 82 L402 82 C412 90 418 102 416 116 L440 260 Q442 272 430 272 L318 272 Q306 272 304 262 " +
  "L282 150 C280 136 270 128 256 126 L150 116 L30 112 Q14 112 14 98 Z";
const PT_SLIDE =
  "M2 36 Q2 30 8 30 L58 30 C64 30 66 44 72 44 L236 44 C244 44 246 24 254 24 L390 24 Q398 24 399 32 L402 86 L2 86 Z";
const PT_GRIP =
  "M300 132 L390 114 C397 113 403 117 404 123 L427 250 C428 257 423 262 416 262 L322 262 " +
  "C316 262 312 258 311 252 L294 144 C293 138 295 133 300 132 Z";

const PISTOL_GUARD_INK =
  "M155 116 C150 134 150 160 168 172 C176 177 186 178 200 178 L248 178 C268 178 282 168 286 150 " +
  "M171 118 C166 134 166 152 178 162 C186 168 196 168 206 168 L246 168 C258 168 266 162 268 150 L268 130";
const PISTOL_GUARD =
  "M156 112 C150 132 150 160 168 172 C176 177 186 178 200 178 L248 178 C268 178 282 168 286 150 L286 124 Z " +
  "M170 116 C166 132 166 152 178 162 C186 168 196 168 206 168 L246 168 C258 168 266 162 268 150 L268 120 Z";

const PT92: Drawing = {
  box: [-30, 4, 480, 296],
  parts: [
    { m: "gold", d: "M398 30 L412 26 L428 29 Q434 31 433 37 L426 41 L415 45 L409 58 L400 60 Z" },
    { m: "metal", evenodd: true, d: PISTOL_GUARD, ink: PISTOL_GUARD_INK },
    { m: "gold", d: "M222 122 C222 136 218 150 206 160 L201 156 C209 147 213 136 213 122 Z" },
    { m: "gold", d: "M318 270 L432 270 Q438 270 438 276 L438 282 L314 282 L314 276 Q314 270 318 270 Z" },
    { m: "steel", d: "M0 31 L262 27 L262 62 L0 62 Z", ink: "M66 29.6 L248 27.4" },
    {
      m: "black",
      d: PT_FRAME,
      ink: "M14 86 L14 98 Q14 112 30 112 L150 116 L256 126 C270 128 280 136 282 150 L304 262 Q306 272 318 272 L430 272 Q442 272 440 260 L416 116 C418 102 412 90 404 86",
    },
    { m: "metal", d: PT_SLIDE },
    { m: "poly", d: PT_GRIP },
    { m: "knurl", ink: false, d: PT_GRIP },
    { m: "metal", d: "M14 30 L16 21 L28 21 L30 30 Z" },
    { m: "metal", d: "M370 24 L372 15 L394 15 L396 24 Z" },
    { m: "gold", d: "M228 92 L268 90 Q274 90 274 96 L272 100 L232 102 Q226 102 226 97 Z" },
    { m: "gold", d: "M344 64 L376 62 Q382 62 382 68 L380 74 L346 76 Q340 76 340 70 Z" },
    { m: "gold", d: circ(338, 146, 4.5) },
    { m: "gold", d: circ(384, 242, 4.5) },
    { m: "dark", d: circ(150, 98, 4.5) },
    { m: "gold", ink: false, d: circ(22, 25.5, 1.8) },
  ],
  lines: [...ticks(318, 360, 7, 32, 60), "M4 74 L400 74", "M30 100 L148 104", "M302 140 L394 122", "M308 252 L420 252"],
  rims: ["M256 26 L390 26", "M8 32 L56 32", "M74 46 L234 46", "M16 84 L400 84"],
  bounce: ["M32 111 L150 115", "M418 120 L440 258", "M170 176 L246 176"],
  sheens: [
    [
      PT_GRIP,
      [
        [350, 150, 40, 30],
        [380, 230, 30, 26],
      ],
    ],
    [PT_SLIDE, [[300, 50, 90, 14]]],
  ],
  axis: "M-30 46 L-4 46",
  floor: [230, 290, 210],
};

/* ── Mouser M1911 · pistol, silver slide and wooden grips ────────────────────────── */

const M_FRAME =
  "M26 84 L398 84 C410 90 420 98 424 108 L412 114 C405 118 402 124 404 132 L434 260 Q436 272 424 272 " +
  "L316 272 Q304 272 302 262 L280 150 C278 136 268 128 254 126 L150 118 L42 114 Q26 114 26 100 Z";
const M_SLIDE = "M2 30 Q2 24 8 24 L386 24 Q394 24 395 30 L398 88 L2 88 Z";
const M_GRIP =
  "M298 136 L392 118 C398 117 403 121 404 127 L426 252 C427 258 422 262 416 262 L320 262 " +
  "C314 262 310 258 309 252 L292 148 C291 142 293 137 298 136 Z";

const M1911: Drawing = {
  box: [-30, 4, 480, 296],
  parts: [
    { m: "metal", d: "M392 34 L404 30 C414 27 424 30 430 38 L426 46 C418 44 410 48 404 58 L396 60 Z" },
    {
      m: "steelDark",
      evenodd: true,
      d:
        "M154 114 C150 136 152 160 168 171 C177 177 190 178 204 178 L248 178 C268 178 282 168 286 150 L286 124 Z " +
        "M168 120 C164 138 166 154 178 162 C186 167 196 168 206 168 L246 168 C258 168 266 162 268 150 L268 122 Z",
      ink:
        "M153 118 C150 138 152 160 168 171 C177 177 190 178 204 178 L248 178 C268 178 282 168 286 150 " +
        "M168 122 C164 138 166 154 178 162 C186 167 196 168 206 168 L246 168 C258 168 266 162 268 150 L268 128",
    },
    { m: "steel", d: "M216 122 L232 122 L232 150 Q232 156 226 156 L222 156 Q216 156 216 150 Z" },
    { m: "metal", d: "M312 270 L426 270 Q432 270 432 275 L432 280 L310 280 L310 275 Q310 270 312 270 Z" },
    {
      m: "steelDark",
      d: M_FRAME,
      ink: "M26 88 L26 100 Q26 114 42 114 L150 118 L254 126 C268 128 278 136 280 150 L302 262 Q304 272 316 272 L424 272 Q436 272 434 260 L404 132 C402 124 405 118 412 114 L424 108 C420 98 412 92 404 88",
    },
    { m: "steel", d: M_SLIDE },
    { m: "metal", d: "M0 34 L5 34 L5 80 L0 80 Z", ink: false },
    { m: "steel", d: "M20 24 L22 15 L32 15 L34 24 Z" },
    { m: "metal", d: "M364 24 L366 13 L390 13 L392 24 Z" },
    {
      m: "dark",
      d: "M236 32 L304 32 Q308 32 308 36 L308 52 Q308 56 304 56 L236 56 Q232 56 232 52 L232 36 Q232 32 236 32 Z",
    },
    { m: "wood", d: M_GRIP },
    { m: "steel", d: circ(326, 152, 5) },
    { m: "steel", d: circ(390, 244, 5) },
    { m: "steelDark", d: "M338 86 L382 84 Q388 84 388 90 L386 96 L342 98 Q336 98 336 92 Z" },
    { m: "steelDark", d: "M222 94 L262 92 Q268 92 268 98 L266 102 L226 104 Q220 104 220 99 Z" },
  ],
  lines: [
    ...ticks(318, 360, 7, 30, 80),
    "M4 70 L396 70",
    "M42 104 L150 108",
    "M322 152 L330 152",
    "M386 244 L394 244",
    "M216 128 L232 128",
    "M216 134 L232 134",
    "M216 140 L232 140",
  ],
  rims: ["M8 26 L386 26", "M240 34 L304 34", "M30 86 L396 86"],
  bounce: ["M44 113 L150 117", "M406 136 L432 258", "M170 176 L246 176"],
  grain: [
    "M306 150 C318 180 322 220 318 256",
    "M330 138 C344 170 350 214 346 258",
    "M356 132 C368 160 378 210 376 258",
    "M380 124 C394 160 402 210 404 256",
    "M318 200 C330 196 340 204 344 216",
  ],
  sheens: [
    [
      M_GRIP,
      [
        [340, 150, 34, 24],
        [390, 220, 26, 30],
      ],
    ],
  ],
  axis: "M-30 46 L-4 46",
  floor: [230, 288, 210],
};

/* ── Precihole Harpy + red dot · carbine, skeleton folding stock ─────────────────── */

const HA_STOCK =
  "M692 70 L1000 74 Q1018 74 1018 92 L1018 180 Q1018 190 1006 190 L988 190 Q977 190 970 184 L720 106 L692 106 Z " +
  "M762 94 L976 94 Q984 94 984 102 L984 158 Q984 168 974 165 Z";
const HA_GRIP =
  "M570 98 L622 98 L650 184 Q653 196 641 196 L606 196 Q596 196 594 186 " +
  "C590 172 588 164 584 156 C580 146 584 138 580 128 Z";

const HARPY: Drawing = {
  box: [-20, -30, 1050, 245],
  parts: [
    {
      m: "metal",
      evenodd: true,
      d:
        "M500 96 C498 120 508 134 530 136 L566 136 C580 136 588 126 590 110 L590 96 Z " +
        "M512 98 C512 116 518 126 532 126 L564 126 C574 126 578 118 578 108 L578 98 Z",
      ink:
        "M500 100 C498 120 508 134 530 136 L566 136 C580 136 588 126 590 110 L590 100 " +
        "M512 100 C512 116 518 126 532 126 L564 126 C574 126 578 118 578 108 L578 100",
    },
    { m: "metal", d: "M546 100 C546 110 542 117 534 122 L530 119 C536 114 539 108 539 100 Z" },
    { m: "metal", evenodd: true, d: HA_STOCK },
    { m: "poly", d: HA_GRIP },
    { m: "knurl", ink: false, d: HA_GRIP },
    {
      m: "metal",
      d: "M206 68 L436 68 L436 96 L214 96 Q206 96 206 88 Z",
      ink: "M414 68 L206 68 L206 88 Q206 96 214 96 L414 96",
    },
    {
      m: "steelDark",
      d: "M262 64 L322 64 Q326 64 326 68 L326 96 Q326 100 322 100 L262 100 Q258 100 258 96 L258 68 Q258 64 262 64 Z",
    },
    { m: "gold", ink: false, d: "M316 64.5 L320 64.5 L320 99.5 L316 99.5 Z" },
    { m: "metal", d: "M210 52 L470 52 L470 66 L210 66 Z", ink: "M236 52 L414 52 M236 66 L414 66" },
    { m: "metal", d: "M4 44 Q0 44 0 48 L0 68 Q0 72 4 72 L212 72 Q216 72 216 68 L216 48 Q216 44 212 44 Z" },
    { m: "steelDark", d: "M204 46 L232 46 Q236 46 236 50 L236 68 Q236 72 232 72 L204 72 Z" },
    { m: "metal", d: "M420 50 L686 50 Q692 50 692 56 L692 100 L420 100 Q414 100 414 94 L414 56 Q414 50 420 50 Z" },
    { m: "metal", d: "M426 44 L640 44 L640 50 L426 50 Z" },
    { m: "metal", d: "M484 30 L546 30 L552 44 L478 44 Z" },
    {
      m: "metal",
      d: "M462 -6 Q458 -6 456 -2 L452 6 L452 30 L456 36 Q458 40 462 40 L566 40 Q570 40 572 36 L576 30 L576 6 L572 -2 Q570 -6 566 -6 Z",
    },
    { m: "metal", d: "M500 -16 L528 -16 Q532 -16 532 -12 L532 -6 L496 -6 L496 -12 Q496 -16 500 -16 Z" },
    { m: "steelDark", d: circ(514, 17, 10) },
    { m: "glassRed", d: "M452 6 L446 4 Q444 4 444 8 L444 28 Q444 32 446 32 L452 30 Z" },
    { m: "steelDark", d: circ(694, 86, 7) },
    {
      m: "dark",
      d: "M600 58 L632 58 Q634 58 634 60 L634 64 Q634 66 632 66 L600 66 Q598 66 598 64 L598 60 Q598 58 600 58 Z",
    },
    { m: "steelDark", ink: false, d: circ(568, 78, 3.5) },
  ],
  lines: [
    ...ticks(432, 636, 10, 44, 50),
    ...ticks(28, 188, 32, 46, 70),
    "M420 78 L688 78",
    "M230 70 L230 94",
    circ(514, 17, 5),
    circ(568, 78, 3.5),
    "M470 -6 L470 40",
    "M558 -6 L558 40",
    "M1004 76 L1004 188",
  ],
  rims: ["M4 46 L212 46", "M214 54 L466 54", "M422 52 L686 52", "M460 -4 L568 -4", "M684 72 L1000 76"],
  bounce: ["M210 95 L434 95", "M722 108 L970 186", "M420 99 L690 99"],
  sheens: [[HA_GRIP, [[610, 130, 30, 40]]]],
  axis: "M-20 58 L-4 58",
  floor: [520, 205, 470],
};

/* ── Crosman SNR 357 · revolver, stainless with a rubber grip ────────────────────── */

const SNR_GRIP =
  "M742 150 C790 140 840 140 870 160 C920 190 980 250 1040 330 C1056 352 1054 384 1030 396 L900 398 " +
  "C880 398 868 390 862 376 C850 350 838 336 822 322 C812 312 800 300 790 296 C776 290 764 280 760 264 " +
  "C750 230 742 190 742 150 Z";
const SNR_FRAME =
  "M404 66 L470 58 Q478 50 492 50 L694 50 L700 42 L742 42 L748 52 L770 56 C786 60 794 74 794 96 " +
  "L794 186 C790 214 776 240 752 252 L540 258 C520 258 470 250 440 236 L404 214 Z " +
  "M482 80 L698 80 Q704 80 704 86 L704 228 Q704 234 698 234 L488 234 Q482 234 482 228 Z";
const SNR_CYL = "M490 84 Q490 78 496 78 L690 78 Q698 78 698 84 L698 230 Q698 236 690 236 L496 236 Q490 236 490 230 Z";
const SNR_BARREL = "M44 82 Q44 76 50 76 L424 74 L424 200 L130 200 C96 200 72 192 58 180 Q46 170 44 158 Z";
const flute = (y: number) =>
  `M528 ${y} L656 ${y} Q666 ${y} 666 ${y + 10} L666 ${y + 18} Q666 ${y + 28} 656 ${y + 28} L528 ${y + 28} ` +
  `Q518 ${y + 28} 518 ${y + 18} L518 ${y + 10} Q518 ${y} 528 ${y} Z`;

const SNR357: Drawing = {
  box: [20, 20, 1060, 400],
  parts: [
    { m: "steelDark", d: "M776 60 L806 50 L846 40 C858 37 866 44 863 52 L838 62 C824 68 814 80 808 98 L790 100 Z" },
    {
      m: "steel",
      evenodd: true,
      d:
        "M548 250 C548 300 568 352 616 362 L680 362 C724 362 748 330 748 250 Z " +
        "M566 254 C566 296 582 338 620 344 L676 344 C710 344 730 318 730 254 Z",
      ink:
        "M548 258 C548 300 568 352 616 362 L680 362 C724 362 748 330 748 254 " +
        "M566 258 C566 296 582 338 620 344 L676 344 C710 344 730 318 730 256",
    },
    { m: "steel", d: "M646 258 C646 292 636 318 614 336 L606 329 C622 312 630 290 630 258 Z" },
    {
      m: "rubber",
      d: SNR_GRIP,
      ink:
        "M794 142 C820 140 846 146 870 160 C920 190 980 250 1040 330 C1056 352 1054 384 1030 396 L900 398 " +
        "C880 398 868 390 862 376 C850 350 838 336 822 322 C812 312 800 300 790 296 C776 290 764 280 760 264",
    },
    { m: "knurl", ink: false, d: SNR_GRIP },
    { m: "steel", d: SNR_BARREL },
    { m: "steelDark", evenodd: true, d: SNR_FRAME },
    { m: "steel", d: SNR_CYL },
    { m: "steelDark", d: flute(98) },
    { m: "steelDark", d: flute(188) },
    { m: "steel", d: "M70 78 L80 60 L112 60 L114 78 Z" },
    { m: "glassRed", ink: false, d: "M81 62 L97 62 L95 70 L79 70 Z" },
    { m: "metal", d: "M700 50 L704 38 L742 38 L746 50 Z" },
    {
      m: "steelDark",
      d: "M716 116 L756 116 Q762 116 762 122 L762 130 Q762 136 756 136 L716 136 Q710 136 710 130 L710 122 Q710 116 716 116 Z",
    },
    { m: "steel", d: circ(450, 170, 6) },
    { m: "steel", d: circ(772, 208, 6) },
    { m: "rubber", d: circ(958, 300, 18) },
  ],
  lines: [
    "M50 140 L424 140",
    "M52 90 L420 88",
    "M502 80 L502 234",
    "M686 80 L686 234",
    "M496 157 L692 157",
    circ(958, 300, 12),
    "M446 170 L454 170",
    "M768 208 L776 208",
  ],
  rims: [
    "M50 79 L420 77",
    "M494 53 L690 53",
    "M498 81 L690 81",
    "M498 160 L690 160",
    "M798 146 C828 144 850 150 866 162",
  ],
  bounce: ["M130 198 L420 198", "M548 256 L748 254", "M900 396 L1030 394", "M498 233 L690 233"],
  sheens: [
    [
      SNR_GRIP,
      [
        [880, 200, 70, 40],
        [990, 330, 40, 50],
      ],
    ],
  ],
  axis: "M20 108 L40 108",
  floor: [560, 408, 470],
};

/* ── Precihole PX100 · scoped rifle ──────────────────────────────────────────────── */

const PX_STOCK =
  "M236 64 L630 62 C640 64 646 72 656 76 C680 74 705 62 730 62 L920 60 C944 60 960 72 976 78 L1000 80 " +
  "L1000 176 L976 176 C900 170 790 156 722 146 C708 150 700 160 698 168 L660 170 " +
  "C656 150 640 120 612 102 L300 100 C276 100 250 98 240 92 Z";

const PX100: Drawing = {
  box: [-10, -28, 1022, 225],
  parts: [
    {
      m: "metal",
      evenodd: true,
      d:
        "M530 96 C528 118 540 134 562 136 L582 136 C596 136 602 124 602 108 L602 96 Z " +
        "M542 98 C542 114 550 126 564 126 L580 126 C588 126 592 118 592 108 L592 98 Z",
      ink:
        "M530 100 C528 118 540 134 562 136 L582 136 C596 136 602 124 602 108 L602 102 " +
        "M542 101 C542 114 550 126 564 126 L580 126 C588 126 592 118 592 108 L592 102",
    },
    { m: "metal", d: "M576 100 C576 110 572 117 564 122 L560 119 C566 114 569 108 569 100 Z" },
    { m: "poly", d: PX_STOCK },
    {
      m: "knurl",
      ink: false,
      d: "M640 90 C660 84 690 82 712 84 L722 140 C708 146 700 156 698 166 L664 166 C660 140 650 112 640 90 Z",
    },
    { m: "rubber", d: "M1000 80 L1008 80 Q1012 80 1012 84 L1012 172 Q1012 176 1008 176 L1000 176 Z" },
    { m: "metal", d: "M100 55 L256 54.5 L256 65.5 L100 65 Z" },
    {
      m: "metal",
      d: "M250 51 L636 50 Q646 50 650 56 L654 64 L250 66 Z",
      ink: "M250 51 L636 50 Q646 50 650 56 L654 64",
    },
    { m: "metal", d: "M16 51 Q12 51 12 55 L12 67 Q12 71 16 71 L104 70 Q108 70 108 66 L108 55 Q108 51 104 51 Z" },
    { m: "metal", d: "M30 51 L34 36 Q35 33 38 33 L58 33 Q61 33 62 36 L66 51 Z" },
    { m: "metal", d: "M488 25 L524 25 L528 50 L484 50 Z" },
    { m: "metal", d: "M574 25 L610 25 L614 50 L570 50 Z" },
    {
      m: "metal",
      d: "M392 -8 Q386 -8 386 -2 L386 26 Q386 32 392 32 L432 32 C446 32 452 22 466 22 L466 2 C452 2 446 -8 432 -8 Z",
    },
    { m: "metal", d: "M464 2 L624 2 L624 22 L464 22 Z" },
    { m: "metal", d: "M534 0 L572 0 L572 24 L534 24 Z" },
    { m: "metal", d: "M540 -14 L566 -14 Q570 -14 570 -10 L570 0 L536 0 L536 -10 Q536 -14 540 -14 Z" },
    { m: "steelDark", d: circ(553, 12, 7) },
    {
      m: "metal",
      d: "M622 2 C636 2 640 -6 652 -6 L690 -6 Q696 -6 696 0 L696 24 Q696 30 690 30 L652 30 C640 30 636 22 622 22 Z",
    },
    { m: "metal", d: "M494 -1 L518 -1 L518 25 L494 25 Z" },
    { m: "metal", d: "M580 -1 L604 -1 L604 25 L580 25 Z" },
    { m: "glassBlue", d: "M386 -2 L381 0 L381 24 L386 26 Z" },
    { m: "glassBlue", d: "M696 0 L700 2 L700 22 L696 24 Z" },
    { m: "steelDark", d: circ(242, 88, 3.5) },
    { m: "dark", d: "M440 56 L470 56 L470 61 L440 61 Z" },
  ],
  lines: [
    "M736 98 C790 96 860 104 922 124 C934 118 940 96 934 70",
    "M262 78 L560 80",
    "M110 55 L110 65",
    "M436 -8 L436 32",
    "M406 -8 L406 32",
    "M666 -6 L666 30",
    "M650 76 L650 64",
    ...rows(92, 164, 12, 1002, 1011),
  ],
  rims: [
    "M16 53 L104 53",
    "M104 56.5 L254 56",
    "M254 52.5 L634 51.5",
    "M392 -6 L432 -6",
    "M466 3.5 L622 3.5",
    "M652 -4 L690 -4",
    "M734 64 L918 62",
  ],
  bounce: ["M300 99 L610 101", "M724 147 C800 158 900 170 976 175", "M466 21 L622 21"],
  sheens: [
    [
      PX_STOCK,
      [
        [840, 80, 120, 18],
        [430, 76, 160, 10],
        [850, 150, 90, 14],
      ],
    ],
  ],
  axis: "M-10 60 L10 60",
  floor: [520, 188, 470],
};

/* ── registry ────────────────────────────────────────────────────────────────────── */

const DRAWINGS: Record<GunId, Drawing> = {
  nx100: NX100,
  pt92: PT92,
  m1911: M1911,
  harpy: HARPY,
  snr357: SNR357,
  px100: PX100,
};

export const GUN_DRAWINGS = Object.fromEntries(
  Object.entries(DRAWINGS).map(([id, dw]) => [id, { box: dw.box, art: (uid: string) => render(dw, uid) }]),
) as Record<GunId, GunDrawing>;

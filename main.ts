// Brewed to Perfection: A Sleepy Owl Barista's First Latte Art
// A tiny owl, one eye barely open, pours a hilariously crooked heart.
// Everything is drawn from flat shapes in code: no packages, no fonts,
// no image assets. Rendered at 2x and downsampled for smooth edges.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";

// Step 1: set up a supersampled RGB framebuffer and a small palette.
// Drawing at double resolution and averaging down gives anti-aliasing
// for free, which keeps the bold flat shapes clean and readable.
const W = 1024;
const H = 1024;
const SS = 2;
const SW = W * SS;
const SH = H * SS;
const buf = new Uint8Array(SW * SH * 3);

type RGB = [number, number, number];
const C = {
  wall: [247, 227, 195] as RGB,
  wallDark: [238, 205, 162] as RGB,
  wood: [146, 94, 58] as RGB,
  woodDark: [110, 68, 40] as RGB,
  owl: [139, 94, 60] as RGB,
  owlDark: [105, 68, 42] as RGB,
  owlLight: [176, 128, 84] as RGB,
  cream: [255, 243, 219] as RGB,
  apron: [64, 145, 140] as RGB,
  apronDark: [46, 110, 106] as RGB,
  orange: [242, 140, 40] as RGB,
  black: [38, 30, 26] as RGB,
  white: [255, 255, 255] as RGB,
  coffee: [92, 54, 32] as RGB,
  milk: [255, 250, 238] as RGB,
  steel: [196, 205, 212] as RGB,
  steelDark: [140, 152, 162] as RGB,
  mug: [214, 74, 62] as RGB,
  mugDark: [172, 52, 44] as RGB,
  pink: [244, 164, 150] as RGB,
  lamp: [255, 196, 86] as RGB,
  leaf: [96, 150, 90] as RGB,
  steam: [190, 178, 165] as RGB,
  board: [74, 62, 54] as RGB,
};

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= SW || y >= SH) return;
  const i = (y * SW + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

// Step 2: the shape toolbox — rectangles, ellipses, polygons and thick
// strokes. Every element of the cafe and the owl is built from these.
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let yy = y0; yy < y1; yy++)
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  const x0 = Math.floor((cx - rx) * SS), x1 = Math.ceil((cx + rx) * SS);
  const y0 = Math.floor((cy - ry) * SS), y1 = Math.ceil((cy + ry) * SS);
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      const dx = (xx / SS - cx) / rx;
      const dy = (yy / SS - cy) / ry;
      if (dx * dx + dy * dy <= 1) px(xx, yy, c);
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  ellipse(cx, cy, r, r, c);
}

function polygon(points: [number, number][], c: RGB): void {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) * SS), x1 = Math.ceil(Math.max(...xs) * SS);
  const y0 = Math.floor(Math.min(...ys) * SS), y1 = Math.ceil(Math.max(...ys) * SS);
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      const x = xx / SS, y = yy / SS;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) px(xx, yy, c);
    }
  }
}

function segDist(
  x: number, y: number,
  ax: number, ay: number, bx: number, by: number,
): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((x - ax) * dx + (y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx, qy = ay + t * dy;
  return Math.hypot(x - qx, y - qy);
}

function stroke(points: [number, number][], width: number, c: RGB): void {
  const r = width / 2;
  for (let s = 0; s < points.length - 1; s++) {
    const [ax, ay] = points[s];
    const [bx, by] = points[s + 1];
    const x0 = Math.floor((Math.min(ax, bx) - r - 1) * SS);
    const x1 = Math.ceil((Math.max(ax, bx) + r + 1) * SS);
    const y0 = Math.floor((Math.min(ay, by) - r - 1) * SS);
    const y1 = Math.ceil((Math.max(ay, by) + r + 1) * SS);
    for (let yy = y0; yy <= y1; yy++)
      for (let xx = x0; xx <= x1; xx++)
        if (segDist(xx / SS, yy / SS, ax, ay, bx, by) <= r) px(xx, yy, c);
  }
  for (const [x, y] of points) circle(x, y, r, c);
}

// A heart drawn from its parametric curve, deliberately skewed: the
// right lobe is squashed and the tip leans hard to one side, so the
// latte art reads as crooked at a glance. This is the punchline.
function crookedHeart(cx: number, cy: number, scale: number, c: RGB): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 90; i++) {
    const t = (i / 90) * Math.PI * 2;
    let hx = 16 * Math.pow(Math.sin(t), 3);
    let hy =
      13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    // Squash the right lobe, stretch the left, and shear the whole
    // heart so the bottom point drifts far left of centre.
    if (hx > 0) hx *= 0.45;
    else hx *= 1.22;
    const shear = -0.68 * (12 - hy) * 0.55;
    pts.push([cx + (hx + shear) * scale, cy - hy * scale * 0.62]);
  }
  polygon(pts, c);
}

// Step 3: paint the cozy morning cafe — warm wall, a chalk menu board,
// hanging lamps, a sunlit window and the wooden counter the mug sits on.
function drawCafe(): void {
  rect(0, 0, W, H, C.wall);
  // Soft vertical wall stripes for a wallpaper feel.
  for (let x = 0; x < W; x += 128) rect(x, 0, 54, 800, C.wallDark);
  // Window with morning light, top right.
  rect(806, 70, 168, 230, C.woodDark);
  rect(822, 86, 136, 198, [255, 224, 150]);
  circle(918, 150, 34, C.lamp);
  rect(884, 86, 10, 198, C.woodDark);
  rect(822, 178, 136, 10, C.woodDark);
  // Chalk menu board, top left, with chalk scribble lines.
  rect(56, 66, 238, 196, C.woodDark);
  rect(72, 82, 206, 164, C.board);
  stroke([[104, 118], [246, 118]], 9, C.cream);
  stroke([[104, 152], [218, 152]], 7, C.steam);
  stroke([[104, 182], [238, 182]], 7, C.steam);
  stroke([[104, 212], [196, 212]], 7, C.steam);
  // Hanging lamps.
  for (const lx of [420, 640]) {
    stroke([[lx, 0], [lx, 74]], 6, C.woodDark);
    polygon([[lx - 52, 126], [lx + 52, 126], [lx + 24, 74], [lx - 24, 74]], C.apronDark);
    circle(lx, 132, 17, C.lamp);
    ellipse(lx, 150, 66, 26, [255, 214, 130]);
  }
  // Shelf with jars behind the counter.
  rect(56, 330, 250, 14, C.wood);
  for (const [jx, jc] of [[96, C.mug], [160, C.apron], [224, C.orange]] as [number, RGB][]) {
    rect(jx, 272, 46, 58, jc);
    rect(jx - 3, 262, 52, 12, C.woodDark);
  }
  // Plant on the counter's far left.
  polygon([[92, 800], [168, 800], [154, 726], [106, 726]], C.mugDark);
  for (const [lx, ly, r] of [[104, 700, 30], [150, 688, 34], [128, 656, 30]] as const)
    circle(lx, ly, r, C.leaf);
  // Counter: top slab and front face with plank lines.
  rect(0, 798, W, 34, C.wood);
  rect(0, 832, W, 192, C.woodDark);
  for (let x = 90; x < W; x += 150) rect(x, 832, 8, 192, C.wood);
  rect(0, 798, W, 8, C.owlLight);
}

// Step 4: the owl herself — round ruffled body, ear tufts, one wide eye
// and one droopy half-shut eye, tiny beak, blush, and a cafe apron.
function drawOwl(): void {
  const cx = 408;
  // Feet peeking over the counter edge.
  ellipse(cx - 96, 806, 44, 17, C.orange);
  ellipse(cx + 96, 806, 44, 17, C.orange);
  // Ear tufts, slightly uneven because she just woke up.
  polygon([[cx - 172, 338], [cx - 216, 178], [cx - 62, 248]], C.owlDark);
  polygon([[cx + 172, 338], [cx + 228, 202], [cx + 62, 248]], C.owlDark);
  // Round body.
  ellipse(cx, 540, 248, 292, C.owl);
  // Ruffled feather scallops around the lower body.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.12 + (i / 8) * 0.76);
    circle(cx + Math.cos(a) * 228, 540 + Math.sin(a) * 268, 34, C.owlDark);
  }
  ellipse(cx, 528, 240, 284, C.owl);
  // A few stray head feathers sticking up.
  stroke([[cx - 30, 262], [cx - 58, 196]], 15, C.owlDark);
  stroke([[cx + 6, 254], [cx + 2, 184]], 15, C.owlDark);
  stroke([[cx + 42, 262], [cx + 74, 202]], 15, C.owlDark);
  // Cream face disc.
  ellipse(cx, 408, 186, 158, C.cream);
  ellipse(cx - 92, 428, 96, 104, C.cream);
  ellipse(cx + 92, 428, 96, 104, C.cream);
  // Left eye: wide open, looking down at the mug with total focus.
  circle(cx - 92, 420, 62, C.white);
  circle(cx - 92, 420, 62, C.white);
  stroke([[cx - 150, 392], [cx - 92, 356], [cx - 34, 392]], 10, C.owlDark);
  circle(cx - 76, 438, 30, C.black);
  circle(cx - 66, 426, 11, C.white);
  // Right eye: half-shut, heavy droopy lid, only a sliver of pupil.
  circle(cx + 92, 420, 62, C.white);
  ellipse(cx + 104, 452, 24, 15, C.black);
  // The lid: a big brown cap swallowing most of the eye.
  polygon(
    [
      [cx + 26, 430], [cx + 44, 372], [cx + 92, 352], [cx + 140, 372],
      [cx + 158, 430], [cx + 128, 452], [cx + 92, 440], [cx + 56, 452],
    ],
    C.owl,
  );
  stroke([[cx + 30, 436], [cx + 66, 456], [cx + 118, 456], [cx + 154, 436]], 11, C.owlDark);
  // Sleepy lashes on the droopy eye.
  stroke([[cx + 140, 448], [cx + 162, 466]], 8, C.owlDark);
  stroke([[cx + 112, 458], [cx + 124, 480]], 8, C.owlDark);
  // Raised worried brow over the open eye; flat tired brow over the shut one.
  stroke([[cx - 146, 332], [cx - 92, 314], [cx - 40, 330]], 13, C.owlDark);
  stroke([[cx + 44, 336], [cx + 140, 344]], 13, C.owlDark);
  // Tiny beak, slightly open with concentration.
  polygon([[cx - 26, 486], [cx + 26, 486], [cx, 528]], C.orange);
  polygon([[cx - 16, 524], [cx + 16, 524], [cx, 546]], C.mugDark);
  // Blush.
  ellipse(cx - 158, 500, 34, 20, C.pink);
  ellipse(cx + 158, 500, 34, 20, C.pink);
  // Apron over the belly: bib, straps, waistband and a pocket.
  polygon(
    [[cx - 132, 600], [cx + 132, 600], [cx + 168, 812], [cx - 168, 812]],
    C.apron,
  );
  polygon([[cx - 132, 600], [cx + 132, 600], [cx + 140, 648], [cx - 140, 648]], C.apronDark);
  stroke([[cx - 104, 604], [cx - 66, 532]], 26, C.apronDark);
  stroke([[cx + 104, 604], [cx + 66, 532]], 26, C.apronDark);
  rect(cx - 62, 706, 124, 74, C.apronDark);
  rect(cx - 62, 706, 124, 14, C.cream);
  // A tiny straight heart embroidered on the pocket — aspiration.
  const hx = cx, hy = 748;
  circle(hx - 13, hy - 8, 14, C.cream);
  circle(hx + 13, hy - 8, 14, C.cream);
  polygon([[hx - 26, hy - 2], [hx + 26, hy - 2], [hx, hy + 30]], C.cream);
  // Left wing resting on the counter, steadying herself.
  ellipse(cx - 238, 656, 62, 128, C.owlDark);
  ellipse(cx - 226, 656, 44, 104, C.owl);
}

// Step 5: the pour — right wing stretched out gripping a tilted steel
// pitcher, a white milk stream, and the mug whose coffee surface holds
// the crooked heart. Steam curls and floating Z's sell the sleepiness.
function drawPour(): void {
  const cx = 408;
  // Right wing reaching toward the pitcher.
  polygon(
    [[cx + 180, 590], [cx + 268, 528], [cx + 300, 588], [cx + 222, 672]],
    C.owlDark,
  );
  polygon(
    [[cx + 196, 598], [cx + 262, 548], [cx + 284, 590], [cx + 232, 652]],
    C.owl,
  );
  // Mug first (so the stream lands on top of it): red body on counter.
  const mx = 756, my = 700;
  ellipse(mx, my + 118, 118, 20, C.woodDark); // saucer shadow line
  ellipse(mx, my + 112, 126, 24, C.cream); // saucer
  polygon([[mx - 104, my], [mx + 104, my], [mx + 88, my + 112], [mx - 88, my + 112]], C.mug);
  ellipse(mx, my + 112, 88, 18, C.mugDark);
  // Mug handle on the right.
  stroke(
    [[mx + 100, my + 22], [mx + 152, my + 34], [mx + 152, my + 78], [mx + 92, my + 92]],
    24, C.mugDark,
  );
  // Coffee surface: dark ellipse, then the crooked cream heart on top.
  ellipse(mx, my, 104, 34, C.mugDark);
  ellipse(mx, my - 3, 96, 30, C.coffee);
  crookedHeart(mx + 16, my - 4, 3.4, C.milk);
  // A stray milk blob that missed the heart entirely.
  circle(mx + 66, my + 8, 9, C.milk);
  circle(mx - 74, my - 6, 6, C.milk);
  // Milk stream from pitcher spout down into the mug.
  stroke([[726, 548], [742, 618], [750, 676]], 13, C.milk);
  stroke([[726, 548], [742, 618], [750, 676]], 5, C.white);
  // Tilted steel pitcher, spout low on the right, gripped by the wing.
  polygon(
    [[636, 452], [742, 500], [726, 556], [690, 604], [612, 576], [606, 492]],
    C.steel,
  );
  polygon([[636, 452], [742, 500], [734, 530], [626, 486]], C.steelDark);
  ellipse(688, 476, 58, 20, C.milk); // milk visible at the tilted rim
  // Pitcher handle, with wing-tip feathers wrapped over it.
  stroke([[622, 486], [572, 506], [574, 562], [620, 578]], 20, C.steelDark);
  ellipse(596, 522, 30, 46, C.owlDark);
  ellipse(600, 522, 20, 34, C.owl);
  // Steam curls rising from the mug.
  for (const sx of [712, 762, 812]) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push([sx + Math.sin(t * Math.PI * 2.2) * 16, 664 - t * 118]);
    }
    stroke(pts, 9, C.steam);
  }
  // Sleepy Z's drifting from the droopy side of her head.
  const drawZ = (zx: number, zy: number, s: number, c: RGB) =>
    stroke(
      [[zx - s, zy - s], [zx + s, zy - s], [zx - s, zy + s], [zx + s, zy + s]],
      Math.max(6, s * 0.34), c,
    );
  drawZ(648, 300, 20, C.apronDark);
  drawZ(706, 238, 28, C.apronDark);
  drawZ(778, 162, 38, C.apronDark);
}

// Step 6: downsample the supersampled buffer, encode a PNG by hand
// (CRC32 + zlib deflate from node:zlib), and write entry.png.
function downsample(): Uint8Array {
  const out = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const i = ((y * SS + dy) * SW + (x * SS + dx)) * 3;
          r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
        }
      }
      const o = (y * W + x) * 3;
      const n = SS * SS;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
    }
  }
  return out;
}

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(rgb: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, W);
  v.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
  return png;
}

// Step 7: compose the scene back-to-front and write the file to the
// output directory the grader provides (falling back to ./output).
drawCafe();
drawOwl();
drawPour();

const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(process.cwd(), "output");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, encodePng(downsample()));
chmodSync(outPath, 0o644);
console.log(`wrote ${outPath}`);

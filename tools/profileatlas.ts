// Packs the pictures of profile_pictures/ (made by tools/faces.ts) into one atlas: client/public/assets/atlas/profiles.png, 16 x 16 cells of 60x60 (256 slots, file-name order).
// Every picture is shrunk with nearest neighbour and the whole atlas is reduced to one 64-colour palette with dithering. profiles.json lists the grid and the file of every slot
// (`npm run profileatlas`). The game reads it as PORTRAIT_ATLAS (shared/data.ts); people.png is no longer used.
import sharp from 'sharp';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(ROOT, process.argv[2] ?? 'profile_pictures'), outDir = path.join(ROOT, 'client', 'public', 'assets', 'atlas');
const CELL = 60, COLS = 16, ROWS = 16, COLORS = 64;
const files = fs.existsSync(src) ? fs.readdirSync(src).filter(f => /\.(png|jpe?g|webp)$/i.test(f)).sort() : [];
if (!files.length) { console.error(`No pictures in ${src}: run  npx tsx tools/faces.ts  first.`); process.exit(1); }
if (files.length > COLS * ROWS) console.warn(`${files.length} pictures: only the first ${COLS * ROWS} fit`);
files.length = Math.min(files.length, COLS * ROWS); const cols = COLS, rows = ROWS;
const cells = await Promise.all(files.map(async (f, i) => ({ input: await sharp(path.join(src, f)).resize(CELL, CELL, { fit: 'cover', kernel: 'nearest' }).png().toBuffer(), left: (i % cols) * CELL, top: Math.floor(i / cols) * CELL })));
const W = cols * CELL, H = rows * CELL;
const { data } = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).raw().toBuffer({ resolveWithObject: true });

/* the palette: median cut over the opaque pixels of the whole atlas */
const px: number[] = []; for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 127) px.push(i * 4);
let boxes: number[][] = [px];
while (boxes.length < COLORS) {
  let bi = -1, best = 0, ch = 0;
  boxes.forEach((bx, i) => { if (bx.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const o of bx) { const v = data[o + c]; if (v < lo) lo = v; if (v > hi) hi = v; } const score = (hi - lo) * Math.sqrt(bx.length); if (score > best) { best = score; bi = i; ch = c; } } });
  if (bi < 0) break;
  const bx = boxes[bi].sort((x, y) => data[x + ch] - data[y + ch]), mid = bx.length >> 1; boxes.splice(bi, 1, bx.slice(0, mid), bx.slice(mid));
}
const palette = boxes.map(bx => [0, 1, 2].map(c => Math.round(bx.reduce((t, o) => t + data[o + c], 0) / bx.length)));
const nearest = (r: number, g: number, b: number) => { let bi = 0, bd = 1e12; for (let i = 0; i < palette.length; i++) { const p = palette[i], d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };

/* Floyd-Steinberg dithering onto that palette (empty slots stay transparent) */
const err = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, o = i * 4; if (data[o + 3] <= 127) { data[o + 3] = 0; continue; }
  const v = [0, 1, 2].map(c => Math.max(0, Math.min(255, data[o + c] + err[i * 3 + c]))); const p = palette[nearest(v[0], v[1], v[2])];
  for (let c = 0; c < 3; c++) {
    const e = v[c] - p[c]; data[o + c] = p[c]; data[o + 3] = 255;
    if (x + 1 < W) err[(i + 1) * 3 + c] += e * 7 / 16;
    if (y + 1 < H) { if (x > 0) err[(i + W - 1) * 3 + c] += e * 3 / 16; err[(i + W) * 3 + c] += e * 5 / 16; if (x + 1 < W) err[(i + W + 1) * 3 + c] += e / 16; }
  }
}
fs.mkdirSync(outDir, { recursive: true });
await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png({ palette: true, colours: COLORS + 1, quality: 100, dither: 0, effort: 10, compressionLevel: 9 }).toFile(path.join(outDir, 'profiles.png'));
fs.writeFileSync(path.join(outDir, 'profiles.json'), JSON.stringify({ file: 'atlas/profiles.png', cell: CELL, cols, rows, count: files.length, files }, null, 1) + '\n');
console.log(`profiles.png: ${files.length} pictures in a ${cols} x ${rows} grid of ${CELL}px cells (${cols * CELL}x${rows * CELL}), ${COLORS} colours, plus profiles.json`);

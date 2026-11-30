// Downloads random faces from thispersondoesnotexist.com, resizes them to 120x120 and saves them (as PNG) in profile_pictures/.
// Waits 5 seconds between pictures and keeps going until stopped (Ctrl+C):  npx tsx tools/faces.ts [folder] [seconds]
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const URL_ = 'https://thispersondoesnotexist.com/';
const dir = process.argv[2] ?? 'profile_pictures';
const wait = (+process.argv[3] || 5) * 1000;
let stop = false;
process.on('SIGINT', () => { stop = true; console.log('\nStopping after this picture…'); });
process.on('SIGTERM', () => { stop = true; });

await mkdir(dir, { recursive: true });
let n = 0;
while (!stop) {
  try {
    const get = async (u: string) => { const r = await fetch(u, { headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'Mozilla/5.0 (compatible; face-fetcher)' } }); if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + u); return r; };
    let res = await get(URL_);
    if ((res.headers.get('content-type') ?? '').includes('text/html')) { /* the site now serves a page: the face is the picture inside it */
      const m = (await res.text()).match(/<img[^>]+src="([^"]+\.(?:jpe?g|png|webp))"/i); if (!m) throw new Error('no picture found on the page');
      res = await get(new URL(m[1], URL_).toString());
    }
    const img = await sharp(Buffer.from(await res.arrayBuffer())).resize(120, 120, { fit: 'cover' }).png().toBuffer();
    const file = join(dir, `face_${Date.now()}.png`); await writeFile(file, img); n++;
    console.log(`#${n} saved ${file} (${img.length} bytes)`);
  } catch (e: any) { console.error('failed:', e.message); }
  if (!stop) await new Promise(r => setTimeout(r, wait));
}
console.log(`Done: ${n} picture(s) in ${dir}/`);

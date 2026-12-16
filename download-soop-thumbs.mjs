// download-soop-thumbs.mjs  (Node 18 이상)
import fs from 'node:fs/promises';

const DATA_FILE = 'js/data/cardsData.js';
const OUT_DIR = 'assets/thumbs';
const MAP_FILE = 'js/data/soopThumbs.js';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';

const IMG_RE =
  /(?:https?:)?\\?\/\\?\/(?:videoimg|stimg|img|liveimg)\.(?:sooplive\.(?:co\.kr|com)|afreecatv\.com)\\?\/[^"'\s\\<>]+/i;

function clean(u) {
  let s = u.replace(/\\\//g, '/').replace(/&amp;/g, '&');
  if (s.startsWith('//')) s = `https:${s}`;
  return s.replace(/^http:/i, 'https:');
}

function extract(text) {
  if (!text) return '';
  const j = text.match(/"(?:titleImage|thumb|thumbnail|img_url|image_url)"\s*:\s*"((?:https?:)?\\?\/\\?\/[^"]+)"/i);
  if (j) return clean(j[1]);
  const og =
    text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (og) return clean(og[1]);
  const c = text.match(IMG_RE);
  return c ? clean(c[0]) : '';
}

async function getText(url, opt = {}) {
  try {
    const r = await fetch(url, { ...opt, headers: { 'User-Agent': UA, ...(opt.headers || {}) } });
    return r.ok ? await r.text() : '';
  } catch {
    return '';
  }
}

async function findThumb(id) {
  const api = 'https://api.m.sooplive.co.kr/station/video/a/view';
  const attempts = [
    () => getText(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://vod.sooplive.co.kr', Referer: 'https://vod.sooplive.co.kr/' },
      body: `nTitleNo=${id}&nApiLevel=10&nPlaylistIdx=0`
    }),
    () => getText(`${api}?nTitleNo=${id}`, { headers: { Referer: 'https://vod.sooplive.co.kr/' } }),
    () => getText(`https://vod.sooplive.co.kr/player/${id}`),
    () => getText(`https://vod.sooplive.com/player/${id}`)
  ];
  for (const run of attempts) {
    const found = extract(await run());
    if (found) return found;
  }
  return '';
}

const src = await fs.readFile(DATA_FILE, 'utf8');
const ids = [...new Set([...src.matchAll(/vod\.sooplive\.(?:co\.kr|com)\/player\/(\d+)/g)].map((m) => m[1]))];
await fs.mkdir(OUT_DIR, { recursive: true });
console.log(`SOOP 영상 ${ids.length}개`);

const map = {};
const failed = [];
for (const [i, id] of ids.entries()) {
  const thumb = await findThumb(id);
  if (!thumb) { failed.push(id); console.log(`[${i + 1}/${ids.length}] 주소 못 찾음 ${id}`); continue; }
  try {
    const r = await fetch(thumb, { headers: { 'User-Agent': UA, Referer: 'https://vod.sooplive.co.kr/' } });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) throw new Error(`${r.status} ${type}`);
    await fs.writeFile(`${OUT_DIR}/soop_${id}.jpg`, Buffer.from(await r.arrayBuffer()));
    map[id] = `assets/thumbs/soop_${id}.jpg`;
    console.log(`[${i + 1}/${ids.length}] OK ${id} <- ${thumb}`);
  } catch (e) {
    failed.push(id);
    console.log(`[${i + 1}/${ids.length}] 다운로드 실패 ${id}: ${e.message} (${thumb})`);
  }
  await new Promise((r) => setTimeout(r, 200));
}

await fs.writeFile(MAP_FILE, `export const SOOP_THUMBS = ${JSON.stringify(map, null, 2)};\n`, 'utf8');
console.log(`성공 ${Object.keys(map).length} / 실패 ${failed.length}`);
if (failed.length) console.log('실패 ID:', failed.join(', '));
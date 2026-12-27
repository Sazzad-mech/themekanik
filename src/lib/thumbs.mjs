// Cover images for the short-form videos, fetched when the site is built and served from the site itself
// (the platforms' own image links expire after a few days, so they're downloaded, not linked).
// TikTok, YouTube and Google Drive give a cover without logging in; Instagram usually does through its
// embed page; Facebook doesn't, so those need a cover uploaded in the Studio.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const THUMB_DIR = path.join(process.cwd(), 'node_modules', '.thumbs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function get(url, as = 'text') {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: as === 'json' ? 'application/json' : '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(r.status + ' ' + url);
  return as === 'json' ? r.json() : as === 'bytes' ? Buffer.from(await r.arrayBuffer()) : r.text();
}
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/\\u0026/g, '&').replace(/\\\//g, '/');

async function coverOf(url) {
  let m;
  if (/tiktok\.com\//.test(url)) return (await get('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), 'json')).thumbnail_url;
  if ((m = /(?:youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([\w-]{6,})/.exec(url))) return `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`;
  if ((m = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(url))) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w720`;
  if ((m = /instagram\.com\/(?:p|reel|reels)\/([\w-]+)/.exec(url))) {
    const html = await get(`https://www.instagram.com/p/${m[1]}/embed/`);
    const hit = /class="EmbeddedMediaImage"[^>]*src="([^"]+)"/.exec(html) || /"display_url":"([^"]+)"/.exec(html) || /<img[^>]+src="(https:\/\/[^"]*(?:cdninstagram|fbcdn)[^"]+)"/.exec(html);
    return hit ? unescape(hit[1]) : null;
  }
  return null;
}

// urls -> { url: '/thumbs/<hash>.jpg' } for every cover that could be fetched
export async function fetchThumbs(urls) {
  fs.mkdirSync(THUMB_DIR, { recursive: true });
  const out = {};
  const list = [...new Set(urls.filter(Boolean))];
  let ok = 0;
  await Promise.all(list.map(async (url, i) => {
    await new Promise((r) => setTimeout(r, (i % 16) * 120)); // be gentle with the platforms
    const name = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16) + '.jpg';
    const file = path.join(THUMB_DIR, name);
    try {
      if (!fs.existsSync(file)) {
        const cover = await coverOf(url);
        if (!cover) return;
        const bytes = await get(cover, 'bytes');
        if (bytes.length < 2000) return;
        fs.writeFileSync(file, bytes);
      }
      out[url] = '/thumbs/' + name;
      ok++;
    } catch (e) { /* no cover for this one; the card keeps its colour */ }
  }));
  console.log(`[thumbs] covers for ${ok} of ${list.length} videos`);
  return out;
}

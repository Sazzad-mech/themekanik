// Copies the site's current galleries, timeline, short-form videos and strays into Sanity,
// so they can be edited in the Studio. Run once, from GitHub: Actions → "Import content to Sanity".
//
// Needs SANITY_API_TOKEN (an Editor token) in the environment. It never prints the token.
// By default it leaves alone anything already in Sanity; pass --overwrite to replace it.
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@sanity/client';
import { readTemplate } from '../src/lib/build-page.mjs';
import { galleryItems, readItem, readFields } from '../src/lib/content.mjs';
import { rewriteLinks } from '../src/lib/routes.mjs';
import { projectId, dataset, apiVersion } from '../sanity.env.mjs';

const token = process.env.SANITY_API_TOKEN;
const overwrite = process.argv.includes('--overwrite');
// --replace=desk,timeline replaces just those documents, keeping everything else as it is in Sanity
const replace = new Set(((process.argv.find((a) => a.startsWith('--replace=')) || '').split('=')[1] || '').split(',').map((x) => x.trim()).filter(Boolean));
if (!projectId) { console.error('No Sanity project ID. Add it to sanity.env.mjs or set SANITY_PROJECT_ID.'); process.exit(1); }
if (!token) { console.error('No SANITY_API_TOKEN. Add it as a repository secret in GitHub.'); process.exit(1); }

const client = createClient({ projectId, dataset, apiVersion, token, useCdn: false });
const MEDIA = JSON.parse(fs.readFileSync('src/media.json', 'utf8'));

// ---- uploads, each file once ----
const uploaded = new Map();
async function upload(ref, kind) {
  const id = (/[0-9a-f]{32}/.exec(ref || '') || [])[0];
  const named = !id && /^\/media\/[\w.-]+$/.test(ref || '') ? ref.slice(7) : null;
  if (!named && (!id || !MEDIA[id])) return undefined;
  const key = kind + (id || named);
  if (!uploaded.has(key)) {
    const file = path.join('public/media', named || `${id}.${MEDIA[id]}`);
    const asset = await client.assets.upload(kind, fs.createReadStream(file), { filename: path.basename(file) });
    uploaded.set(key, asset._id);
    process.stdout.write('.');
  }
  return { _type: kind, asset: { _type: 'reference', _ref: uploaded.get(key) } };
}
let n = 0;
const k = () => 'k' + (n++).toString(36);

async function save(doc) {
  const exists = await client.getDocument(doc._id);
  if (exists && !overwrite && !replace.has(doc._id)) { console.log(`\n• ${doc._id}: already in Sanity, left as it is`); return; }
  await client.createOrReplace(doc);
  console.log(`\n✓ ${doc._id}`);
}

// ---- galleries ----
const GALLERIES = {
  'posters-dd': ['Posters · Dessert Delight', 'Posters'], 'posters-agro': ['Posters · Agrotech and edtech', 'Posters'],
  'posters-starbase': ['Posters · Starbase', 'Posters'], 'posters-sbl': ['Posters · Startup Bangladesh', 'Posters'], 'posters-personal': ['Posters · Just for me', 'Posters'],
  'photography-beat': ['Photography · Beat the Heat', 'Photography'], 'photography-slow': ['Photography · Slow mornings', 'Photography'],
  'photography-menu': ['Photography · The menu', 'Photography'], 'photography-drop': ['Photography · Dropbeat Clothing', 'Photography'],
  'cinema-opener': ['Cinematography · Opening clip', 'Cinematography'], 'cinema-wide': ['Cinematography · Wide', 'Cinematography'], 'cinema-tall': ['Cinematography · Tall', 'Cinematography'],
  'otc-photos-warm': ['Off the clock · Photos · Warm', 'Off the clock'], 'otc-photos-fog': ['Off the clock · Photos · Fog', 'Off the clock'],
  'otc-photos-night': ['Off the clock · Photos · Night', 'Off the clock'], 'otc-photos-blue': ['Off the clock · Photos · Blue', 'Off the clock'],
  'otc-films-favourites': ['Off the clock · Movies · The two favourites', 'Off the clock'], 'otc-films-wall': ['Off the clock · Movies · The wall', 'Off the clock'],
  'otc-music': ['Off the clock · Music I like', 'Off the clock'],
};

function findContainers(nodes, out = []) {
  for (const n of nodes) {
    if (!Array.isArray(n)) continue;
    if (n[1]['data-cms']) out.push(n);
    findContainers(n[2] || [], out);
  }
  return out;
}

function vars(script, names) {
  return new Function('DCLogic', `${script}\n;return {${names.map((v) => `${v}: typeof ${v} === 'undefined' ? null : ${v}`).join(',')}};`)(class {});
}

console.log(`Importing into Sanity project ${projectId}, dataset ${dataset}${overwrite ? ' (overwriting)' : ''}`);

for (const file of ['Work-posters', 'Work-photography', 'Work-cinematography', 'Off-the-clock']) {
  const { ast } = readTemplate(file);
  for (const c of findContainers(ast)) {
    const key = c[1]['data-cms'];
    const items = [];
    for (const el of galleryItems(c)) {
      const it = readItem(el);
      items.push({ _type: 'galleryItem', _key: k(), alt: it.alt, caption: it.caption || undefined, image: await upload(it.image, 'image'), video: it.video ? await upload(it.video, 'file') : undefined });
    }
    const [title, page] = GALLERIES[key] || [key, file];
    await save({ _id: `gallery-${key}`, _type: 'gallery', key, title, page, items });
  }
}

// ---- the desk on the home page ----
{
  const doc = { _id: 'desk', _type: 'desk' };
  for (const [key, f] of Object.entries(readFields(readTemplate('Home-alt').ast))) {
    const [, card, name] = key.split('.');
    doc[card] = doc[card] || { _type: 'object' };
    if (f.tag === 'text') doc[card][name] = f.value;
    else if (f.tag === 'img') doc[card][name] = { ...(await upload(f.value, 'image')), alt: f.alt || undefined };
    else if (f.tag === 'video') {
      doc[card][name] = await upload(f.value, 'file');
      if (f.still) doc[card].still = await upload(f.still, 'image');
    }
  }
  for (const c of Object.values(doc)) if (c && c._type === 'object') delete c._type;
  await save(doc);
}

// ---- where I've worked ----
{
  const { ITEMS } = vars(readTemplate('Where-ive-worked').script, ['ITEMS']);
  const entries = [];
  for (const i of ITEMS) {
    entries.push({ _type: 'timelineEntry', _key: k(), kind: i[0], kindLabel: i[1], when: i[2], org: i[3], role: i[4], logo: await upload(i[5], 'image'), initials: i[6], points: i[7], note: i[8] || undefined,
      links: i[9].map((l) => ({ _type: 'link', _key: k(), label: l[0], href: rewriteLinks(l[1]) })) });
  }
  await save({ _id: 'timeline', _type: 'timeline', entries });
}

// ---- short-form videos ----
{
  const { GROUPS } = vars(readTemplate('Work-video-short-form').script, ['GROUPS']);
  const groups = [];
  for (const g of GROUPS) {
    groups.push({ _type: 'videoGroup', _key: k(), name: g[0], page: g[1] ? rewriteLinks(g[1]) : undefined, logo: await upload(g[2], 'image'), logoAdapts: !!g[3], logoHeight: g[4] || undefined,
      background: g[5], text: g[6], through: g[7] || undefined, note: g[8] || undefined,
      videos: g[9].map((v) => ({ _type: 'shortVideo', _key: k(), title: v[0], views: v[1] || undefined, url: v[2] || undefined })) });
  }
  await save({ _id: 'shortForm', _type: 'shortForm', groups });
}

// ---- strays ----
{
  const { STRAYS } = vars(readTemplate('Off-the-clock').script, ['STRAYS']);
  const items = [];
  for (const s of STRAYS) items.push({ _type: 'stray', _key: k(), photo: await upload(s[0], 'image'), video: s[1] ? await upload(s[1], 'file') : undefined, alt: s[2], line: s[3] || undefined });
  await save({ _id: 'strays', _type: 'strays', items });
}

console.log(`\nDone. ${uploaded.size} files uploaded.`);

import { createClient } from '@sanity/client';
import { projectId, dataset, apiVersion } from '../../sanity.env.mjs';

const QUERY = `{
  "galleries": *[_type == "gallery" && defined(key)]{ key, "items": items[]{ alt, caption, "image": image.asset->url, "video": video.asset->url } },
  "timeline": *[_id == "timeline"][0].entries[]{ kind, kindLabel, when, org, role, "logo": logo.asset->url, initials, points, note, links[]{ label, href } },
  "shortForm": *[_id == "shortForm"][0].groups[]{ name, page, "logo": logo.asset->url, logoAdapts, logoHeight, background, text, through, note, videos[]{ title, views, url, "thumbnail": thumbnail.asset->url } },
  "strays": *[_id == "strays"][0].items[]{ "photo": photo.asset->url, "video": video.asset->url, alt, line },
  "desk": *[_id == "desk"][0],
  "cv": *[_id == "settings"][0].cv.asset->url
}`;
const DESK_ASSETS = `*[_type in ["sanity.imageAsset", "sanity.fileAsset"] && _id in $ids]{ _id, url }`;

// Sanity serves images resized and in modern formats when asked
const sized = (url, w = 1600) => (url && /\.(jpe?g|png|webp)$/i.test(url) ? `${url}?auto=format&fit=max&w=${w}&q=82` : url || '');

let cached;
export async function loadContent() {
  if (cached !== undefined) return cached;
  if (!projectId) return (cached = null);
  try {
    const client = createClient({ projectId, dataset, apiVersion, useCdn: false });
    const d = await client.fetch(QUERY);
    // desk cards: flatten into "desk.<card>.<field>" spots, with file URLs
    const fields = {};
    if (d.desk) {
      const refs = [];
      for (const [card, v] of Object.entries(d.desk)) {
        if (card.startsWith('_') || !v || typeof v !== 'object') continue;
        for (const [k, x] of Object.entries(v)) if (x && x.asset) refs.push(x.asset._ref);
      }
      const urls = Object.fromEntries((refs.length ? await client.fetch(DESK_ASSETS, { ids: refs }) : []).map((a) => [a._id, a.url]));
      for (const [card, v] of Object.entries(d.desk)) {
        if (card.startsWith('_') || !v || typeof v !== 'object') continue;
        for (const [k, x] of Object.entries(v)) {
          const key = `desk.${card}.${k}`;
          if (typeof x === 'string') fields[key] = x;
          else if (x && x.asset && urls[x.asset._ref]) {
            if (k === 'still') { fields[`desk.${card}.videoStill`] = sized(urls[x.asset._ref], 800); continue; }
            fields[key] = k === 'video' ? urls[x.asset._ref] : sized(urls[x.asset._ref], 800);
            if (x.alt) fields[key + 'Alt'] = x.alt;
          }
        }
      }
    }
    // the CV: downloads with a proper file name
    if (d.cv) fields['site.cv'] = d.cv + '?dl=Sazzad-Rahman-CV.pdf';
    const galleries = {};
    for (const g of d.galleries || []) {
      galleries[g.key] = (g.items || []).filter((i) => i && (i.image || i.video)).map((i) => ({ ...i, image: sized(i.image) }));
    }
    cached = {
      fields,
      galleries,
      timeline: (d.timeline || []).map((e) => ({ ...e, logo: sized(e.logo, 200) })),
      shortForm: (d.shortForm || []).map((g) => ({ ...g, logo: sized(g.logo, 400), videos: (g.videos || []).map((v) => ({ ...v, thumbnail: sized(v.thumbnail, 540) })) })),
      strays: (d.strays || []).map((s) => ({ ...s, photo: sized(s.photo, 1400) })),
    };
    console.log(`[sanity] loaded ${Object.keys(galleries).length} galleries, ${cached.timeline.length} timeline entries, ${cached.shortForm.length} video groups, ${cached.strays.length} strays`);
  } catch (e) {
    console.warn('[sanity] could not load content, using the built-in content instead:', e.message);
    cached = null;
  }
  return cached;
}

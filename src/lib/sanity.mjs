import { createClient } from '@sanity/client';
import { projectId, dataset, apiVersion } from '../../sanity.env.mjs';

const QUERY = `{
  "galleries": *[_type == "gallery" && defined(key)]{ key, "items": items[]{ alt, caption, "image": image.asset->url, "video": video.asset->url } },
  "timeline": *[_id == "timeline"][0].entries[]{ kind, kindLabel, when, org, role, "logo": logo.asset->url, initials, points, note, links[]{ label, href } },
  "shortForm": *[_id == "shortForm"][0].groups[]{ name, page, "logo": logo.asset->url, logoAdapts, logoHeight, background, text, through, note, videos[]{ title, views, url } },
  "strays": *[_id == "strays"][0].items[]{ "photo": photo.asset->url, "video": video.asset->url, alt, line }
}`;

// Sanity serves images resized and in modern formats when asked
const sized = (url, w = 1600) => (url && /\.(jpe?g|png|webp)$/i.test(url) ? `${url}?auto=format&fit=max&w=${w}&q=82` : url || '');

let cached;
export async function loadContent() {
  if (cached !== undefined) return cached;
  if (!projectId) return (cached = null);
  try {
    const client = createClient({ projectId, dataset, apiVersion, useCdn: false });
    const d = await client.fetch(QUERY);
    const galleries = {};
    for (const g of d.galleries || []) {
      galleries[g.key] = (g.items || []).filter((i) => i && (i.image || i.video)).map((i) => ({ ...i, image: sized(i.image) }));
    }
    cached = {
      galleries,
      timeline: (d.timeline || []).map((e) => ({ ...e, logo: sized(e.logo, 200) })),
      shortForm: (d.shortForm || []).map((g) => ({ ...g, logo: sized(g.logo, 400) })),
      strays: (d.strays || []).map((s) => ({ ...s, photo: sized(s.photo, 1400) })),
    };
    console.log(`[sanity] loaded ${Object.keys(galleries).length} galleries, ${cached.timeline.length} timeline entries, ${cached.shortForm.length} video groups, ${cached.strays.length} strays`);
  } catch (e) {
    console.warn('[sanity] could not load content, using the built-in content instead:', e.message);
    cached = null;
  }
  return cached;
}

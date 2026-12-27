import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';
import { projectId, dataset } from './sanity.env.mjs';
import { THUMB_DIR } from './src/lib/thumbs.mjs';

// video covers are fetched while pages build; put them in the finished site
const thumbs = { name: 'thumbs', hooks: { 'astro:build:done': ({ dir }) => {
  const to = path.join(dir.pathname, 'thumbs');
  if (!fs.existsSync(THUMB_DIR)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(THUMB_DIR)) fs.copyFileSync(path.join(THUMB_DIR, f), path.join(to, f));
} } };

const integrations = [thumbs];
if (projectId) {
  // the content editor, at /studio
  const sanity = (await import('@sanity/astro')).default;
  const react = (await import('@astrojs/react')).default;
  integrations.push(sanity({ projectId, dataset, useCdn: false, studioBasePath: '/studio' }), react());
}

export default defineConfig({
  site: process.env.SITE_URL || 'https://themekanik.vercel.app',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  compressHTML: false,
  integrations,
});

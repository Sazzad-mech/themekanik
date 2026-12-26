import { defineConfig } from 'astro/config';
import { projectId, dataset } from './sanity.env.mjs';

const integrations = [];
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

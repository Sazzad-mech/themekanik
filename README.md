# the mekanik

Sazzad Rahman's portfolio and creative archive. Built with [Astro](https://astro.build), content in [Sanity](https://www.sanity.io), hosted on [Vercel](https://vercel.com).

## How it's put together

- `src/dc/` holds one template per page. Each is the page's markup plus a small script with its data and behaviour (filters, lightboxes, the desk, the quizzes).
- `src/runtime/dc-runtime.js` renders those templates, both when the site is built (so every page is real HTML) and in the browser (so the interactive parts work).
- `src/lib/routes.mjs` lists every page, its URL and its description for search engines and link previews.
- `public/media/` holds the images, videos and the CV.
- `src/lib/sanity.mjs` and `src/lib/content.mjs` pull the editable parts from Sanity at build time. Without a Sanity project, the site uses what's in the templates.

## What's editable in Sanity

Open `/studio` on the live site.

- **Where I've worked**: the timeline.
- **Short-form videos**: brands, videos, views and links.
- **Strays**: the cats and dogs.
- **Galleries**: posters, photography, cinematography clips, and the photos, movies and music on Off the clock.

Publishing in the Studio rebuilds the site in about a minute (once the deploy hook is set up).

Everything else (case study text, page layouts) lives in `src/dc/` for now.

## Running it on your computer

```
npm install
npm run dev
```

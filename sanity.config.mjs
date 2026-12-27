import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { schemaTypes } from './sanity/schemas.js';
import { projectId, dataset } from './sanity.env.mjs';

const SINGLETONS = ['desk', 'timeline', 'shortForm', 'strays', 'settings'];

// the Studio's sidebar, one entry per page of the site
const structure = (S) => {
  const single = (title, type) => S.listItem().title(title).id(type).child(S.document().title(title).schemaType(type).documentId(type));
  const galleries = (title, page) => S.documentList().title(title).schemaType('gallery')
    .filter('_type == "gallery" && page == $page').params({ page }).defaultOrdering([{ field: '_id', direction: 'asc' }])
    .initialValueTemplates([]);
  const page = (title, items) => S.listItem().title(title).id(title.toLowerCase().replace(/\W+/g, '-')).child(S.list().title(title).items(items));
  return S.list().title('Pages').items([
    page('Home', [single('Desk cards', 'desk')]),
    page('Where I’ve worked', [single('Timeline', 'timeline'), single('CV', 'settings')]),
    S.listItem().title('Posters').id('posters').child(galleries('Posters', 'Posters')),
    S.listItem().title('Photography').id('photography').child(galleries('Photography', 'Photography')),
    S.listItem().title('Cinematography').id('cinematography').child(galleries('Cinematography', 'Cinematography')),
    single('Short-form videos', 'shortForm'),
    page('Off the clock', [
      single('Strays', 'strays'),
      S.listItem().title('Photos, movies and music').id('otc-galleries').child(galleries('Photos, movies and music', 'Off the clock')),
    ]),
  ]);
};

export default defineConfig({
  name: 'themekanik',
  title: 'the mekanik',
  projectId,
  dataset,
  plugins: [structureTool({ structure })],
  schema: {
    types: schemaTypes,
    // galleries and the one-of-a-kind documents are made by the import; no "new" buttons for them
    templates: (t) => t.filter(({ schemaType }) => !SINGLETONS.includes(schemaType) && schemaType !== 'gallery'),
  },
  document: {
    actions: (prev, { schemaType }) => (SINGLETONS.includes(schemaType) || schemaType === 'gallery'
      ? prev.filter(({ action }) => !['duplicate', 'delete', 'unpublish'].includes(action)) : prev),
    newDocumentOptions: () => [],
  },
});

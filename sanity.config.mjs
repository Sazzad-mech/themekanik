import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { schemaTypes } from './sanity/schemas.js';
import { projectId, dataset } from './sanity.env.mjs';

const SINGLETONS = ['timeline', 'shortForm', 'strays'];

export default defineConfig({
  name: 'themekanik',
  title: 'the mekanik',
  projectId: projectId || import.meta.env?.PUBLIC_SANITY_PROJECT_ID,
  dataset,
  plugins: [
    structureTool({
      structure: (S) => S.list().title('Content').items([
        S.listItem().title('Where I’ve worked').id('timeline').child(S.document().schemaType('timeline').documentId('timeline')),
        S.listItem().title('Short-form videos').id('shortForm').child(S.document().schemaType('shortForm').documentId('shortForm')),
        S.listItem().title('Strays').id('strays').child(S.document().schemaType('strays').documentId('strays')),
        S.divider(),
        S.documentTypeListItem('gallery').title('Galleries'),
      ]),
    }),
  ],
  schema: {
    types: schemaTypes,
    // one of each singleton: no "new" button for them
    templates: (t) => t.filter(({ schemaType }) => !SINGLETONS.includes(schemaType)),
  },
  document: {
    actions: (prev, { schemaType }) => (SINGLETONS.includes(schemaType) ? prev.filter(({ action }) => !['duplicate', 'delete', 'unpublish'].includes(action)) : prev),
  },
});

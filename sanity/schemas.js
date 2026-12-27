import { defineType, defineField, defineArrayMember } from 'sanity';

const altField = defineField({ name: 'alt', title: 'Description', type: 'string', description: 'What the picture or clip shows, for screen readers and search engines.', validation: (r) => r.required() });

export const galleryItem = defineType({
  name: 'galleryItem', title: 'Picture or clip', type: 'object',
  fields: [
    defineField({ name: 'image', title: 'Image', type: 'image', options: { hotspot: true }, description: 'For a clip, this is the still shown before it plays.' }),
    defineField({ name: 'video', title: 'Video (MP4)', type: 'file', options: { accept: 'video/mp4' }, description: 'Only for clips. Keep it short and small: a muted loop under 10 MB.' }),
    altField,
    defineField({ name: 'caption', title: 'Caption', type: 'string', description: 'Shown under the item, where the layout has a caption.' }),
  ],
  preview: { select: { title: 'alt', subtitle: 'caption', media: 'image' } },
});

export const gallery = defineType({
  name: 'gallery', title: 'Gallery', type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Name', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'page', title: 'Page', type: 'string', readOnly: true }),
    defineField({ name: 'key', title: 'Spot on the site', type: 'string', readOnly: true, description: 'Which gallery on the site this fills. Set when it was made.' }),
    defineField({ name: 'items', title: 'Items', type: 'array', of: [defineArrayMember({ type: 'galleryItem' })], description: 'Drag to reorder. The layout repeats its pattern for extra items.' }),
  ],
  preview: { select: { title: 'title', count: 'items', media: 'items.0.image' }, prepare: ({ title, count, media }) => ({ title: (title || '').replace(/^[^·]+·\s*/, ''), subtitle: `${(count || []).length} items`, media }) },
});

export const timelineEntry = defineType({
  name: 'timelineEntry', title: 'Place', type: 'object',
  fields: [
    defineField({ name: 'org', title: 'Organisation', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'role', title: 'Role', type: 'string' }),
    defineField({ name: 'when', title: 'When', type: 'string', description: 'For example: Sep – Dec 2026' }),
    defineField({ name: 'kind', title: 'Filter', type: 'string', options: { list: [{ title: 'Job', value: 'job' }, { title: 'Gig', value: 'gig' }, { title: 'My brand', value: 'own' }], layout: 'radio' }, initialValue: 'job' }),
    defineField({ name: 'kindLabel', title: 'Label', type: 'string', description: 'The small tag, for example: Internship, Strategy gig' }),
    defineField({ name: 'logo', title: 'Logo', type: 'image' }),
    defineField({ name: 'initials', title: 'Initials', type: 'string', description: 'Shown when there is no logo.' }),
    defineField({ name: 'points', title: 'What I did', type: 'array', of: [{ type: 'string' }] }),
    defineField({ name: 'note', title: 'Note', type: 'string' }),
    defineField({ name: 'links', title: 'Links', type: 'array', description: 'A page on this site, like /work/nuport, or a full link.', of: [defineArrayMember({ type: 'object', name: 'link', fields: [{ name: 'label', type: 'string', title: 'Label' }, { name: 'href', type: 'string', title: 'Link' }], preview: { select: { title: 'label', subtitle: 'href' } } })] }),
  ],
  preview: { select: { title: 'org', subtitle: 'when', media: 'logo' } },
});

export const timeline = defineType({
  name: 'timeline', title: 'Where I’ve worked', type: 'document',
  fields: [defineField({ name: 'entries', title: 'Places, newest first', type: 'array', of: [defineArrayMember({ type: 'timelineEntry' })] })],
  preview: { prepare: () => ({ title: 'Where I’ve worked' }) },
});

export const shortVideo = defineType({
  name: 'shortVideo', title: 'Video', type: 'object',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'views', title: 'Views', type: 'string', description: 'For example: 9.1M or 540K. Leave empty if unknown.' }),
    defineField({ name: 'url', title: 'Link', type: 'url', description: 'TikTok, Instagram, Facebook or YouTube link.' }),
    defineField({ name: 'thumbnail', title: 'Cover', type: 'image', description: 'Optional. TikTok, YouTube and most Instagram covers are fetched by themselves; Facebook ones need uploading here (a screenshot works).' }),
  ],
  preview: { select: { title: 'title', subtitle: 'views', media: 'thumbnail' } },
});

export const videoGroup = defineType({
  name: 'videoGroup', title: 'Brand', type: 'object',
  fields: [
    defineField({ name: 'name', title: 'Brand', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'through', title: 'Made through', type: 'string', description: 'For example: Through Winterhill Media' }),
    defineField({ name: 'page', title: 'Case study page', type: 'string', description: 'A page on this site, like /work/starbase. Optional.' }),
    defineField({ name: 'logo', title: 'Logo', type: 'image' }),
    defineField({ name: 'logoAdapts', title: 'Logo turns white in dark mode', type: 'boolean', initialValue: false }),
    defineField({ name: 'logoHeight', title: 'Logo height (px)', type: 'number', initialValue: 24 }),
    defineField({ name: 'background', title: 'Card colour', type: 'string', description: 'A hex colour, like #E2136E', initialValue: '#111111' }),
    defineField({ name: 'text', title: 'Card text colour', type: 'string', initialValue: '#FFFFFF' }),
    defineField({ name: 'note', title: 'Note', type: 'text', rows: 2 }),
    defineField({ name: 'videos', title: 'Videos', type: 'array', of: [defineArrayMember({ type: 'shortVideo' })] }),
  ],
  preview: { select: { title: 'name', subtitle: 'through', media: 'logo' } },
});

export const shortForm = defineType({
  name: 'shortForm', title: 'Short-form videos', type: 'document',
  fields: [defineField({ name: 'groups', title: 'Brands', type: 'array', of: [defineArrayMember({ type: 'videoGroup' })] })],
  preview: { prepare: () => ({ title: 'Short-form videos' }) },
});

export const stray = defineType({
  name: 'stray', title: 'Stray', type: 'object',
  fields: [
    defineField({ name: 'photo', title: 'Photo', type: 'image', options: { hotspot: true }, validation: (r) => r.required() }),
    defineField({ name: 'video', title: 'Video (optional)', type: 'file', options: { accept: 'video/mp4' } }),
    altField,
    defineField({ name: 'line', title: 'Line', type: 'string', description: 'The one-liner under the photo.' }),
  ],
  preview: { select: { title: 'line', subtitle: 'alt', media: 'photo' } },
});

export const strays = defineType({
  name: 'strays', title: 'Strays', type: 'document',
  fields: [defineField({ name: 'items', title: 'Cats and dogs', type: 'array', of: [defineArrayMember({ type: 'stray' })] })],
  preview: { prepare: () => ({ title: 'Strays' }) },
});

export const schemaTypes = [galleryItem, gallery, timelineEntry, timeline, shortVideo, videoGroup, shortForm, stray, strays];

// ---- the desk on the home page ----
// [key, name in the Studio, extra fields]
export const DESK_CARDS = [
  ['poster', '01 · Posters', ['image']],
  ['branding', '02 · Branding', ['image']],
  ['grading', '03 · Colour grading', ['before', 'after']],
  ['phone', '04 · Short-form', ['video', 'still']],
  ['browser', '05 · Web', ['image', 'address']],
  ['sticky', '06 · Systems', ['image']],
  ['packaging', '07 · Packaging', ['image', 'image2']],
  ['strategy', '08 · Strategy', ['image', 'label']],
  ['food', '09 · Photography', ['image']],
  ['carousel', '10 · Carousels', ['image']],
  ['cinema', '11 · Cinematography', ['video', 'still']],
];
const imageWithAlt = (name, title, description) => defineField({ name, title, type: 'image', options: { hotspot: true }, description,
  fields: [defineField({ name: 'alt', title: 'Description', type: 'string', description: 'What the picture shows.' })] });
const EXTRA = {
  image: () => imageWithAlt('image', 'Picture'),
  image2: () => imageWithAlt('image2', 'Second picture', 'Shown beside the first one.'),
  before: () => imageWithAlt('before', 'Before (log) frame', 'The ungraded frame, shown on the left.'),
  after: () => imageWithAlt('after', 'After (graded) frame', 'The graded frame, shown on the right. Use the same shot and size as the before frame.'),
  address: () => defineField({ name: 'address', title: 'Address bar text', type: 'string' }),
  label: () => defineField({ name: 'label', title: 'Word on the card', type: 'string' }),
  video: () => defineField({ name: 'video', title: 'Video (MP4)', type: 'file', options: { accept: 'video/mp4' }, description: 'A short muted loop, ideally under 5 MB.' }),
  still: () => imageWithAlt('still', 'Still', 'Shown while the clip loads.'),
};
export const desk = defineType({
  name: 'desk', title: 'Desk cards', type: 'document',
  fields: DESK_CARDS.map(([key, title, extra]) => defineField({
    name: key, title, type: 'object', options: { collapsible: true, collapsed: true },
    fields: [
      defineField({ name: 'title', title: 'Title', type: 'string', description: 'The link text under the card.' }),
      defineField({ name: 'subtitle', title: 'Subtitle', type: 'string' }),
      ...extra.map((x) => EXTRA[x]()),
    ],
  })),
  preview: { prepare: () => ({ title: 'Desk cards' }) },
});
schemaTypes.push(desk);

// ---- one-off settings: the CV ----
export const settings = defineType({
  name: 'settings', title: 'CV', type: 'document',
  fields: [
    defineField({ name: 'cv', title: 'CV (PDF)', type: 'file', options: { accept: 'application/pdf' }, description: 'The “Download my CV” button on Where I’ve worked. Upload a new PDF here and publish to replace it.' }),
  ],
  preview: { prepare: () => ({ title: 'CV' }) },
});
schemaTypes.push(settings);

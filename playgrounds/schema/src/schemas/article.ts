import { defineField, defineSchema } from '@localess/schema';

import { Card } from './card';
import { Section } from './section';
import { Size } from './size';

/** A second `root`, with a field of every kind and the constraints each kind takes. */
export const Article = defineSchema({
  id: 'Article',
  type: 'root',
  displayName: 'Article',
  description: 'A field of every kind',
  labels: ['blog'],
  previewField: 'title',
  fields: [
    defineField({ name: 'title', kind: 'text', displayName: 'Title', required: true, translatable: true, minLength: 3, maxLength: 120 }),
    defineField({ name: 'summary', kind: 'textarea', displayName: 'Summary', translatable: true, maxLength: 300 }),
    defineField({ name: 'body', kind: 'richtext', displayName: 'Body', required: true, translatable: true }),
    defineField({ name: 'notes', kind: 'markdown', displayName: 'Notes', description: 'For editors, not shown on the site' }),
    defineField({ name: 'readingTime', kind: 'number', displayName: 'Reading time', minValue: 1, maxValue: 120 }),
    defineField({ name: 'accent', kind: 'color', displayName: 'Accent color' }),
    defineField({ name: 'publishDate', kind: 'date', displayName: 'Publish date', required: true, minDate: '2020-01-01' }),
    defineField({ name: 'reviewedAt', kind: 'datetime', displayName: 'Reviewed at' }),
    defineField({ name: 'featured', kind: 'boolean', displayName: 'Featured' }),
    defineField({ name: 'size', kind: 'option', displayName: 'Size', required: true, source: Size }),
    defineField({ name: 'sizes', kind: 'options', displayName: 'Also fits', minValues: 1, maxValues: 2, source: Size }),
    defineField({ name: 'canonical', kind: 'link', displayName: 'Canonical link' }),
    defineField({ name: 'author', kind: 'reference', displayName: 'Author', required: true, path: 'authors' }),
    defineField({ name: 'related', kind: 'references', displayName: 'Related', maxValues: 3, path: 'articles' }),
    defineField({ name: 'cover', kind: 'asset', displayName: 'Cover', required: true, translatable: true, fileType: 'image' }),
    defineField({ name: 'downloads', kind: 'assets', displayName: 'Downloads', fileType: 'application' }),
    defineField({ name: 'hero', kind: 'schema', displayName: 'Hero', schemas: [Card] }),
    defineField({ name: 'sections', kind: 'schemas', displayName: 'Sections', minValues: 1, maxValues: 10, schemas: [Section, Card] }),
  ],
});

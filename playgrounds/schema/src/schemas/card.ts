import { defineField, defineSchema } from '@localess/schema';

import { Size } from './size';

/** A `node` that lists itself: `cards` nests cards in cards, to any depth. A self-reference stays an id string. */
export const Card = defineSchema({
  id: 'Card',
  type: 'node',
  displayName: 'Card',
  previewField: 'title',
  fields: [
    defineField({ name: 'title', kind: 'text', displayName: 'Title', required: true, translatable: true, maxLength: 60 }),
    defineField({ name: 'image', kind: 'asset', displayName: 'Image', fileType: 'image' }),
    defineField({ name: 'link', kind: 'link', displayName: 'Link', translatable: true }),
    defineField({ name: 'size', kind: 'option', displayName: 'Size', source: Size }),
    defineField({ name: 'cards', kind: 'schemas', displayName: 'Nested cards', schemas: ['Card'] }),
  ],
});

import type { SchemaComponentExport, SchemaEnumExport, SchemaExport, SchemaField } from '@localess/model';

/*
 * The schemas of the content fixtures, as the Management API exports them: what `localess schema pull`, `schema diff`
 * and `type generate` read. `schemas.mts` holds the types of the same content, which the fixtures are written against.
 */

const buttonType: SchemaEnumExport = {
  id: 'ButtonType',
  type: 'enum',
  displayName: 'Button Type',
  description: 'It will define the visual part of a button.',
  labels: ['button'],
  values: [
    { name: 'Primary', value: 'primary' },
    { name: 'Secondary', value: 'secondary' },
  ],
};

const button: SchemaComponentExport = {
  id: 'Button',
  type: 'node',
  displayName: 'Button',
  description: 'A button',
  labels: ['button'],
  previewField: 'label',
  fields: [
    {
      name: 'label',
      kind: 'text',
      displayName: 'Label',
      description: 'Text that will appear inside the button',
      required: true,
      translatable: true,
    },
    { name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' },
  ],
};

/** A block with required text fields, the first its preview. */
function block(id: string, description: string, names: string[]): SchemaComponentExport {
  return {
    id,
    type: 'node',
    description,
    previewField: names[0],
    fields: names.map((name): SchemaField => ({ name, kind: 'text', required: true, translatable: true })),
  };
}

const page: SchemaComponentExport = {
  id: 'Page',
  type: 'root',
  displayName: 'Page',
  previewField: 'title',
  fields: [
    { name: 'title', kind: 'text', displayName: 'Title', translatable: true },
    { name: 'description', kind: 'textarea', displayName: 'Description', translatable: true },
    { name: 'buttons', kind: 'schemas', displayName: 'Buttons', schemas: ['Button'] },
    {
      name: 'blocks',
      kind: 'schemas',
      displayName: 'Blocks',
      schemas: ['Chart', 'ClientNote', 'NewBlock', 'RichText', 'Section', 'teaser-card'],
    },
    { name: 'content', kind: 'richtext', displayName: 'Content', description: 'Rich Text example', translatable: true },
    { name: 'hero', kind: 'asset', displayName: 'Hero', fileType: 'image' },
    { name: 'cta', kind: 'link', displayName: 'Call to action' },
    { name: 'website', kind: 'link', displayName: 'Website' },
    { name: 'related', kind: 'reference', displayName: 'Related' },
  ],
};

const title = (translatable: boolean): SchemaField => ({
  name: 'title',
  kind: 'text',
  displayName: 'Title',
  ...(translatable ? { translatable } : {}),
});

/** A schema of the field-kind documents, previewed by its title. */
function titled(id: string, type: 'root' | 'node', displayName: string, fields: SchemaField[]): SchemaComponentExport {
  return { id, type, displayName, previewField: 'title', fields };
}

const child = (level: string): SchemaField => ({ name: 'child', kind: 'schema', displayName: 'Child', schemas: [level] });

/** `fieldsplain` and `fieldsi18n`: one field of every kind. References and blocks are never translatable. */
function everyKind(id: string, translatable: boolean, card: string): SchemaComponentExport {
  const values = translatable ? { translatable } : {};
  return {
    id,
    type: 'root',
    displayName: id,
    previewField: 'text',
    fields: [
      { name: 'text', kind: 'text', displayName: 'Text', ...values },
      { name: 'textarea', kind: 'textarea', displayName: 'Textarea', ...values },
      { name: 'richtext', kind: 'richtext', displayName: 'Rich Text', ...values },
      { name: 'markdown', kind: 'markdown', displayName: 'Markdown', ...values },
      { name: 'number', kind: 'number', displayName: 'Number', ...values },
      { name: 'color', kind: 'color', displayName: 'Color', ...values },
      { name: 'date', kind: 'date', displayName: 'Date', ...values },
      { name: 'datetime', kind: 'datetime', displayName: 'Datetime', ...values },
      { name: 'boolean', kind: 'boolean', displayName: 'Boolean', ...values },
      { name: 'option', kind: 'option', displayName: 'Option', source: 'colour', ...values },
      { name: 'options', kind: 'options', displayName: 'Options', source: 'colour', ...values },
      { name: 'link', kind: 'link', displayName: 'Link', ...values },
      { name: 'reference', kind: 'reference', displayName: 'Reference' },
      { name: 'references', kind: 'references', displayName: 'References' },
      { name: 'asset', kind: 'asset', displayName: 'Asset', ...values, ...(translatable ? {} : { fileType: 'image' }) },
      { name: 'assets', kind: 'assets', displayName: 'Assets', ...values },
      { name: 'block', kind: 'schema', displayName: 'Block', schemas: [card] },
      { name: 'blocks', kind: 'schemas', displayName: 'Blocks', schemas: [card] },
    ],
  };
}

/** The schemas of the platform's "Contents (all fields)" test template, whose documents `fields.mts` serves. */
const templateSchemas: SchemaExport[] = [
  {
    id: 'colour',
    type: 'enum',
    displayName: 'Colour',
    values: [
      { name: 'Red', value: 'red' },
      { name: 'Green', value: 'green' },
      { name: 'Blue', value: 'blue' },
    ],
  },
  titled('cardplain', 'node', 'Card (plain)', [title(false)]),
  titled('card', 'node', 'Card', [title(true)]),
  everyKind('fieldsplain', false, 'cardplain'),
  everyKind('fieldsi18n', true, 'card'),
  ...[1, 2, 3, 4].map(n => titled(`level${n}`, 'node', `Level ${n}`, [title(true), child(`level${n + 1}`)])),
  titled('level5', 'node', 'Level 5', [title(true)]),
  titled('nestedpage', 'root', 'Nested page', [title(true), child('level1')]),
  titled('target', 'root', 'Target', [title(true)]),
];

const pointer = (name: string, kind: 'link' | 'reference' | 'asset'): SchemaField => ({ name, kind });

/** Every schema of the mock space. */
export const schemaExports: SchemaExport[] = [
  buttonType,
  button,
  page,
  block('teaser-card', 'A teaser card: its schema id is not a type name', ['title', 'text']),
  block('NewBlock', 'A block no playground has a component for', ['text']),
  block('ClientNote', 'A note rendered in the browser only', ['text']),
  block('Chart', 'A chart, rendered by a server component', ['title']),
  block('RichText', "A block named like the SDK's LocalessRichText component", ['text']),
  { id: 'Section', type: 'node' },
  ...templateSchemas,
  titled('targetref', 'root', 'Target with a reference', [title(true), pointer('reference', 'reference')]),
  titled('edgecases', 'root', 'Edge cases', [
    title(false),
    pointer('emptyLink', 'link'),
    pointer('emptyContentLink', 'link'),
    pointer('folderLink', 'link'),
    pointer('unpublishedLink', 'link'),
    pointer('deletedLink', 'link'),
    pointer('emptyReference', 'reference'),
    pointer('unpublishedReference', 'reference'),
    pointer('deletedReference', 'reference'),
    pointer('nestedReference', 'reference'),
    pointer('emptyAsset', 'asset'),
    pointer('deletedAsset', 'asset'),
  ]),
  {
    id: 'rich-text-page',
    type: 'root',
    displayName: 'Rich text page',
    fields: [
      { name: 'richtext', kind: 'richtext', displayName: 'Rich Text' },
      { name: 'markdown', kind: 'markdown', displayName: 'Markdown' },
    ],
  },
];

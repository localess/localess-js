import type { ContentAsset, ContentLink, ContentReference, ContentRichText } from '@localess/model';
import { describe, expectTypeOf, it } from 'vitest';

import { defineConfig, defineEnum, defineSchema } from './define.js';
import type { InferContent, InferContentData, InferEnum } from './infer.js';

const ButtonType = defineEnum({
  id: 'ButtonType',
  values: [
    { name: 'Primary', value: 'primary' },
    { name: 'Secondary', value: 'secondary' },
  ],
});

const Button = defineSchema({
  id: 'Button',
  type: 'node',
  fields: [
    { name: 'label', kind: 'text', required: true },
    { name: 'kind', kind: 'option', source: ButtonType },
    { name: 'icon', kind: 'asset' },
  ],
});

const Section = defineSchema({
  id: 'Section',
  type: 'node',
  fields: [{ name: 'body', kind: 'richtext' }],
});

const Page = defineSchema({
  id: 'Page',
  type: 'root',
  fields: [
    { name: 'title', kind: 'text', required: true },
    { name: 'count', kind: 'number' },
    { name: 'published', kind: 'boolean', required: true },
    { name: 'blocks', kind: 'schemas', schemas: [Button] },
    { name: 'any', kind: 'schema', schemas: [Button, Section] },
  ],
});

const config = defineConfig({ schemas: [Page, Button, Section, ButtonType] });
void config;

const Status = defineEnum({
  id: 'Status',
  values: [
    { name: 'Draft', value: 'draft' },
    { name: 'Published', value: 'published' },
    { name: 'Archived', value: 'archived' },
  ],
});

const EmptyEnum = defineEnum({ id: 'EmptyEnum' });

const Card = defineSchema({
  id: 'Card',
  type: 'node',
  fields: [
    { name: 'summary', kind: 'textarea' },
    { name: 'body', kind: 'markdown' },
    { name: 'accent', kind: 'color' },
    { name: 'publishedOn', kind: 'date' },
    { name: 'updatedAt', kind: 'datetime' },
    { name: 'cta', kind: 'link' },
    { name: 'gallery', kind: 'assets' },
    { name: 'author', kind: 'reference' },
    { name: 'related', kind: 'references' },
    { name: 'tags', kind: 'options', source: Status },
  ],
});

const Site = defineSchema({
  id: 'Site',
  type: 'root',
  fields: [
    { name: 'status', kind: 'option', source: Status },
    { name: 'card', kind: 'schema', schemas: [Card] },
    { name: 'cards', kind: 'schemas', schemas: [Card] },
  ],
});

const Feed = defineSchema({
  id: 'Feed',
  type: 'root',
  fields: [{ name: 'title', kind: 'text', required: true }],
});

const richConfig = defineConfig({ schemas: [Status, EmptyEnum, Card, Site, Feed] });
void richConfig;

const NoNodesRoot = defineSchema({
  id: 'NoNodesRoot',
  type: 'root',
  fields: [{ name: 'any', kind: 'schema', schemas: [] }],
});
const noNodesConfig = defineConfig({ schemas: [NoNodesRoot] });
void noNodesConfig;

const Orphan = defineSchema({
  id: 'Orphan',
  type: 'node',
  fields: [{ name: 'kind', kind: 'option', source: 'DoesNotExist' }],
});
const orphanConfig = defineConfig({ schemas: [Orphan] });
void orphanConfig;

describe('InferEnum', () => {
  it('is the literal union of values', () => {
    expectTypeOf<InferEnum<typeof ButtonType>>().toEqualTypeOf<'primary' | 'secondary'>();
    expectTypeOf<InferEnum<typeof Status>>().toEqualTypeOf<'draft' | 'published' | 'archived'>();
  });

  it('falls back to string when values are absent', () => {
    expectTypeOf<InferEnum<typeof EmptyEnum>>().toEqualTypeOf<string>();
  });
});

describe('comprehensive node field coverage', () => {
  type CardContent = InferContent<typeof Card, typeof richConfig>;

  it('maps every remaining primitive-like kind to string', () => {
    expectTypeOf<CardContent['summary']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<CardContent['body']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<CardContent['accent']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<CardContent['publishedOn']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<CardContent['updatedAt']>().toEqualTypeOf<string | undefined>();
  });

  it('maps link, assets, reference, references to their structural content types', () => {
    expectTypeOf<CardContent['cta']>().toEqualTypeOf<ContentLink | undefined>();
    expectTypeOf<CardContent['gallery']>().toEqualTypeOf<ContentAsset[] | undefined>();
    expectTypeOf<CardContent['author']>().toEqualTypeOf<ContentReference | undefined>();
    expectTypeOf<CardContent['related']>().toEqualTypeOf<ContentReference[] | undefined>();
  });

  it('resolves options to an array of the referenced enum literal union', () => {
    expectTypeOf<CardContent['tags']>().toEqualTypeOf<('draft' | 'published' | 'archived')[] | undefined>();
  });
});

describe('root schema exercising all field kinds', () => {
  type SiteContent = InferContent<typeof Site, typeof richConfig>;
  type CardContent = InferContent<typeof Card, typeof richConfig>;

  it('resolves option and restricted schema/schemas against the referenced definitions', () => {
    expectTypeOf<SiteContent['status']>().toEqualTypeOf<'draft' | 'published' | 'archived' | undefined>();
    expectTypeOf<SiteContent['card']>().toEqualTypeOf<CardContent | undefined>();
    expectTypeOf<SiteContent['cards']>().toEqualTypeOf<CardContent[] | undefined>();
  });
});

describe('fallback branches', () => {
  it('option with an unresolvable source degrades to string', () => {
    type OrphanContent = InferContent<typeof Orphan, typeof orphanConfig>;
    expectTypeOf<OrphanContent['kind']>().toEqualTypeOf<string | undefined>();
  });

  it('schema with an empty allow-list degrades to the minimal shape', () => {
    type NoNodesContent = InferContent<typeof NoNodesRoot, typeof noNodesConfig>;
    expectTypeOf<NonNullable<NoNodesContent['any']>>().toEqualTypeOf<{ _id: string; _schema: string }>();
  });

  it('InferContentData unions every root schema in the config', () => {
    type Content = InferContentData<typeof richConfig>;
    expectTypeOf<Content['_schema']>().toEqualTypeOf<'Site' | 'Feed'>();
  });
});

describe('InferContent', () => {
  type ButtonContent = InferContent<typeof Button, typeof config>;
  type PageContent = InferContent<typeof Page, typeof config>;

  it('adds _id and literal _schema', () => {
    expectTypeOf<ButtonContent['_id']>().toEqualTypeOf<string>();
    expectTypeOf<ButtonContent['_schema']>().toEqualTypeOf<'Button'>();
  });

  it('splits required vs optional and maps primitives', () => {
    expectTypeOf<PageContent['title']>().toEqualTypeOf<string>();
    expectTypeOf<PageContent['published']>().toEqualTypeOf<boolean>();
    expectTypeOf<PageContent['count']>().toEqualTypeOf<number | undefined>();
  });

  it('resolves option to the referenced enum literal union', () => {
    expectTypeOf<ButtonContent['kind']>().toEqualTypeOf<'primary' | 'secondary' | undefined>();
  });

  it('maps structural content types', () => {
    expectTypeOf<ButtonContent['icon']>().toEqualTypeOf<ContentAsset | undefined>();
    type SectionContent = InferContent<typeof Section, typeof config>;
    expectTypeOf<SectionContent['body']>().toEqualTypeOf<ContentRichText | undefined>();
  });

  it('schemas resolves to the allowed schemas content array; schema to the union of its allowed schemas', () => {
    expectTypeOf<PageContent['blocks']>().toEqualTypeOf<ButtonContent[] | undefined>();
    type AnyBlock = NonNullable<PageContent['any']>;
    expectTypeOf<AnyBlock['_schema']>().toEqualTypeOf<'Button' | 'Section'>();
  });
});

describe('InferContentData', () => {
  it('is the union of root content types', () => {
    type Content = InferContentData<typeof config>;
    expectTypeOf<Content['_schema']>().toEqualTypeOf<'Page'>();
  });
});

describe('recursive nodes', () => {
  const Tree = defineSchema({
    id: 'Tree',
    type: 'node',
    fields: [
      { name: 'label', kind: 'text', required: true },
      { name: 'children', kind: 'schemas', schemas: ['Tree'] },
      { name: 'leaf', kind: 'schema', schemas: ['Leaf'] },
    ],
  });
  const Leaf = defineSchema({ id: 'Leaf', type: 'node', fields: [{ name: 'parent', kind: 'schema', schemas: ['Tree'] }] });
  const treeConfig = defineConfig({ schemas: [Tree, Leaf] });
  void treeConfig;
  type TreeContent = InferContent<typeof Tree, typeof treeConfig>;

  it('resolves a node that lists itself, or another node that lists it back, at any depth', () => {
    type Child = NonNullable<TreeContent['children']>[number];
    expectTypeOf<Child['label']>().toEqualTypeOf<string>();
    expectTypeOf<NonNullable<NonNullable<Child['children']>[number]['children']>[number]['_schema']>().toEqualTypeOf<'Tree'>();
    expectTypeOf<NonNullable<NonNullable<TreeContent['leaf']>['parent']>['_schema']>().toEqualTypeOf<'Tree'>();
    expectTypeOf({
      _id: '1',
      _schema: 'Tree' as const,
      label: 'root',
      children: [{ _id: '2', _schema: 'Tree' as const, label: 'child', leaf: { _id: '3', _schema: 'Leaf' as const } }],
    }).toExtend<TreeContent>();
  });

  it('makes a deprecated field optional, required or not, as the editor lets it be emptied', () => {
    const Post = defineSchema({
      id: 'Post',
      type: 'root',
      fields: [
        { name: 'title', kind: 'text', required: true, deprecated: false },
        { name: 'teaser', kind: 'text', required: true, deprecated: true, deprecatedDescription: 'Use lead' },
        { name: 'note', kind: 'number', deprecated: true },
      ],
    });
    const posts = defineConfig({ schemas: [Post] });
    void posts;
    expectTypeOf<InferContent<typeof Post, typeof posts>>().toEqualTypeOf<{
      _id: string;
      _schema: 'Post';
      title: string;
      teaser?: string;
      note?: number;
    }>();
  });

  it('makes a field optional while all it could be filled with is deprecated', () => {
    const Old = defineEnum({ id: 'Old', values: [{ name: 'Red', value: 'red', deprecated: true }] });
    const Mixed = defineEnum({
      id: 'Mixed',
      values: [
        { name: 'Red', value: 'red', deprecated: true, deprecatedDescription: 'Use blue' },
        { name: 'Blue', value: 'blue' },
      ],
    });
    const Banner = defineSchema({ id: 'Banner', type: 'node', deprecated: true, deprecatedDescription: 'Use Card' });
    const Card = defineSchema({ id: 'Card', type: 'node', deprecated: false });
    const Post = defineSchema({
      id: 'Post',
      type: 'root',
      fields: [
        { name: 'old', kind: 'option', source: Old, required: true },
        { name: 'mixed', kind: 'options', source: Mixed, required: true },
        { name: 'hero', kind: 'schema', schemas: [Banner], required: true },
        { name: 'body', kind: 'schemas', schemas: [Banner, Card], required: true },
      ],
    });
    const posts = defineConfig({ schemas: [Post, Old, Mixed, Banner, Card] });
    void posts;
    type BannerContent = { _id: string; _schema: 'Banner' };
    type CardContent = { _id: string; _schema: 'Card' };
    // The deprecated ones stay in the types: content still has them.
    expectTypeOf<InferContent<typeof Post, typeof posts>>().toEqualTypeOf<{
      _id: string;
      _schema: 'Post';
      old?: 'red';
      mixed: ('red' | 'blue')[];
      hero?: BannerContent;
      body: (BannerContent | CardContent)[];
    }>();
  });

  it('keeps a field that allows a schema deprecated only by a flag as it says: nobody knows its value here', () => {
    const flag = false as boolean;
    const Sale = defineSchema({ id: 'Sale', type: 'node', deprecated: flag });
    const Tones = defineEnum({ id: 'Tones', values: [{ name: 'Red', value: 'red' }], deprecated: flag });
    expectTypeOf(Sale.deprecated).toEqualTypeOf<boolean | undefined>();
    expectTypeOf(Tones.deprecated).toEqualTypeOf<boolean | undefined>();
    const Post = defineSchema({ id: 'Post', type: 'root', fields: [{ name: 'hero', kind: 'schema', schemas: [Sale], required: true }] });
    const posts = defineConfig({ schemas: [Post, Sale, Tones] });
    void posts;
    expectTypeOf<InferContent<typeof Post, typeof posts>>().toEqualTypeOf<{
      _id: string;
      _schema: 'Post';
      hero: { _id: string; _schema: 'Sale' };
    }>();
  });
});

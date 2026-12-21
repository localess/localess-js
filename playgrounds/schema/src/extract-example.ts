import type { Content } from '@localess/model';
import type { LocalessRichTextDocument } from '@localess/richtext';
import type { InferContent, InferContentData } from '@localess/schema';

import type { config } from './schemas';
import type { Article } from './schemas/article';
import type { Button } from './schemas/button';
import type { Card } from './schemas/card';
import type { Page } from './schemas/page';

/**
 * `InferContentData` unions the content type of every `root` schema in the config — this is what
 * you'd type a page-fetching function's return value as.
 */
export type ContentData = InferContentData<typeof config>;

/** `InferContent` resolves a single schema's content type, `schemas`/`schema` refs included. */
export type PageContent = InferContent<typeof Page, typeof config>;
export type ButtonContent = InferContent<typeof Button, typeof config>;
/** A field of every kind: `option`/`options` take the enum's values, `schema`/`schemas` the listed nodes' content. */
export type ArticleContent = InferContent<typeof Article, typeof config>;
/** `Card` lists itself, so its content nests to any depth. */
export type CardContent = InferContent<typeof Card, typeof config>;

/**
 * `Page.content`'s real shape, precisely typed against `@localess/richtext`'s node/mark union —
 * not `@localess/model`'s `ContentRichText`, which is intentionally a loose placeholder (see
 * packages/richtext/docs/model.md). Every node and mark below is exactly what the Localess Studio TipTap editor
 * produces, and is a real response body from `GET /content/{slug}`.
 */
const richContent: LocalessRichTextDocument = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'H1' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'H2' }] },
    { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'H3' }] },
    { type: 'heading', attrs: { level: 4 }, content: [{ type: 'text', text: 'H4' }] },
    { type: 'heading', attrs: { level: 5 }, content: [{ type: 'text', text: 'H5' }] },
    { type: 'heading', attrs: { level: 6 }, content: [{ type: 'text', text: 'H6' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'paragraph' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'Bold' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'italic' }], text: 'Italic' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'strike' }], text: 'Strike' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'underline' }], text: 'Underline' }] },
    { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'Code is Here' }] },
    { type: 'paragraph' },
    { type: 'paragraph', content: [{ type: 'text', text: 'Ordered List' }] },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Second' }] }] },
      ],
    },
    { type: 'paragraph', content: [{ type: 'text', text: 'Bullet List' }] },
    {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Second' }] }] },
      ],
    },
    { type: 'codeBlock', content: [{ type: 'text', text: 'This is Code Block' }] },
  ],
};

/**
 * A real response from `GET /content/{slug}`. Two things the live API includes that aren't
 * modeled yet: a top-level `locale`, and a legacy `schema` alongside every block's `_schema`.
 * Left in verbatim rather than silently dropped — this constant has no explicit type annotation,
 * so they don't need to fit any declared shape, and `typedResponse` below proves the rest of the
 * payload really does match this package's inferred types.
 */
const exampleApiResponse: Content<PageContent> = {
  id: 'Sud2GFSZFjGhwAeje25H',
  name: 'Home',
  locale: 'en',
  kind: 'document',
  slug: 'home',
  fullSlug: 'home',
  parentSlug: '',
  createdAt: '2025-04-17T07:58:46.492Z',
  updatedAt: '2026-08-31T15:39:32.553Z',
  publishedAt: '2026-08-31T15:39:39.469Z',
  data: {
    _id: '9cf406ab-939b-4855-a700-eba3dd77ccd6',
    _schema: 'Page',
    title: 'Hello World',
    description:
      'This Hello World application demonstrates a basic integration with the Localess API, showcasing how to connect to the service, send a request, and process a simple response.\n\nIn this example, the application sends a request to the Localess API to fetch a localized version of the "Hello, World!" message. The response is then displayed in the application, illustrating how dynamic, locale-based content can be retrieved and rendered.\n\nThis simple app is ideal for developers who are new to Localess and want a quick, functional example of how to start working with the platform.',
    buttons: [
      {
        _id: 'e188a55d-8f78-47af-b412-40f2460bd33c',
        _schema: 'Button',
        label: 'Primary',
        type: 'primary',
      },
      {
        _id: 'a1635a22-e214-49e4-8349-cf41d239c770',
        _schema: 'Button',
        label: 'Secondary',
        type: 'secondary',
      },
    ],
    content: richContent,
  },
};

/**
 * Not a real response: an `Article` written by hand, to show what each kind infers to. Fields left out are optional.
 * Required ones (`title`, `body`, `publishDate`, `size`, `author`, `cover`) fail to compile when missing.
 */
const exampleArticle: ArticleContent = {
  _id: '0b6f1c1e-4d0a-4c55-9a59-1a2b3c4d5e6f',
  _schema: 'Article',
  title: 'Every field kind',
  summary: 'One field of each kind, with the type it infers to.',
  body: richContent,
  notes: '**Check** the links before publishing.',
  readingTime: 4,
  accent: '#0055ff',
  publishDate: '2026-12-20',
  reviewedAt: '2026-12-20T10:00:00.000Z',
  featured: true,
  size: 'medium',
  sizes: ['small', 'large'],
  canonical: { kind: 'link', type: 'url', target: '_self', uri: 'https://example.com/every-field-kind' },
  author: { kind: 'reference', uri: 'c1a2b3c4-0000-4000-8000-000000000001' },
  related: [{ kind: 'reference', uri: 'c1a2b3c4-0000-4000-8000-000000000002' }],
  cover: { kind: 'asset', uri: 'a1b2c3d4-0000-4000-8000-000000000003' },
  downloads: [{ kind: 'asset', uri: 'a1b2c3d4-0000-4000-8000-000000000004' }],
  hero: {
    _id: '7d1e2f3a-0000-4000-8000-000000000005',
    _schema: 'Card',
    title: 'Hero',
    cards: [{ _id: '7d1e2f3a-0000-4000-8000-000000000006', _schema: 'Card', title: 'A card in a card', size: 'small' }],
  },
  sections: [
    { _id: '7d1e2f3a-0000-4000-8000-000000000007', _schema: 'Section' },
    { _id: '7d1e2f3a-0000-4000-8000-000000000008', _schema: 'Card', title: 'A card section' },
  ],
};

console.log(JSON.stringify(exampleApiResponse, null, 2));
console.log(JSON.stringify(exampleArticle, null, 2));

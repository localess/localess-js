import type { FixtureDocument, FixtureFolder } from '../types.mts';
import { IDS } from './ids.mts';
import type { Page } from './schemas.mts';

const CREATED = '2026-01-10T09:00:00.000Z';
const UPDATED = '2026-02-01T09:00:00.000Z';
const PUBLISHED = '2026-02-01T09:05:00.000Z';

/** `blog`, a top-level folder. */
export const blogFolder: FixtureFolder = {
  id: IDS.blogFolder,
  kind: 'folder',
  name: 'Blog',
  slug: 'blog',
  fullSlug: 'blog',
  parentSlug: '',
  createdAt: CREATED,
  updatedAt: CREATED,
};

/** `blog/archive`, a folder inside `blog`, so `excludeChildren` has a deeper level to leave out. */
export const archiveFolder: FixtureFolder = {
  id: IDS.archiveFolder,
  kind: 'folder',
  name: 'Archive',
  slug: 'archive',
  fullSlug: 'blog/archive',
  parentSlug: 'blog',
  createdAt: CREATED,
  updatedAt: CREATED,
};

function helloWorld(title: string, description: string): Page {
  return {
    _id: 'e2e-hello-world-page',
    _schema: 'Page',
    title,
    description,
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Read more on ' },
            { type: 'text', text: 'localess.app', marks: [{ type: 'link', attrs: { href: 'https://localess.app', target: '_blank' } }] },
          ],
        },
      ],
    },
    hero: { kind: 'asset', uri: IDS.heroAsset },
    cta: { kind: 'link', type: 'content', target: '_self', uri: IDS.home },
    website: { kind: 'link', type: 'url', target: '_blank', uri: 'https://localess.app' },
    related: { kind: 'reference', uri: IDS.home },
  };
}

/**
 * `blog/hello-world`: every field kind the client resolves (an asset, a content link, a URL link, a reference to Home).
 * Published in English and German only, so other locales fall back to English.
 */
export const helloWorldPost: FixtureDocument = {
  id: IDS.helloWorld,
  kind: 'document',
  name: 'Hello World',
  slug: 'hello-world',
  fullSlug: 'blog/hello-world',
  parentSlug: 'blog',
  createdAt: CREATED,
  updatedAt: UPDATED,
  publishedAt: PUBLISHED,
  published: {
    en: helloWorld('Hello from the blog', 'A post that links, references and shows an asset.'),
    de: helloWorld('Hallo aus dem Blog', 'Ein Beitrag, der verlinkt, referenziert und ein Asset zeigt.'),
  },
  draft: {
    en: helloWorld('Hello from the blog (draft)', 'A post that links, references and shows an asset.'),
    de: helloWorld('Hallo aus dem Blog (draft)', 'Ein Beitrag, der verlinkt, referenziert und ein Asset zeigt.'),
  },
};

const firstPostPage: Page = { _id: 'e2e-first-post-page', _schema: 'Page', title: 'The first post', description: 'From the archive.' };

/** `blog/archive/first-post`, two levels down. */
export const firstPost: FixtureDocument = {
  id: IDS.firstPost,
  kind: 'document',
  name: 'First post',
  slug: 'first-post',
  fullSlug: 'blog/archive/first-post',
  parentSlug: 'blog/archive',
  createdAt: CREATED,
  updatedAt: CREATED,
  publishedAt: CREATED,
  published: { en: firstPostPage },
  draft: { en: firstPostPage },
};

const upcomingPage: Page = { _id: 'e2e-upcoming-page', _schema: 'Page', title: 'Coming soon', description: 'Not published yet.' };

/** `blog/upcoming`, never published: a published read is a `404`, a draft read with a Preview token finds it. */
export const upcomingPost: FixtureDocument = {
  id: IDS.upcoming,
  kind: 'document',
  name: 'Upcoming',
  slug: 'upcoming',
  fullSlug: 'blog/upcoming',
  parentSlug: 'blog',
  createdAt: UPDATED,
  updatedAt: UPDATED,
  draft: { en: upcomingPage },
};

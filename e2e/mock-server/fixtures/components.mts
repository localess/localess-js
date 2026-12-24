import type { FixtureDocument } from '../types.mts';
import { IDS } from './ids.mts';
import type { Block, Page, TeaserCard } from './schemas.mts';

const CREATED = '2026-12-01T09:00:00.000Z';

/** The block every playground that registers a `componentsDir` serves with its `TeaserCard` file. */
export const teaserCard: TeaserCard = {
  _id: 'e2e-components-teaser',
  _schema: 'teaser-card',
  title: 'Teaser from the folder',
  text: 'Found by the type name of its schema id.',
};

/** A schema no playground has a component for, as when a schema is added in Localess before the code. */
export const newBlock: Block & { text: string } = {
  _id: 'e2e-components-new-block',
  _schema: 'NewBlock',
  text: 'Rendered only by a component nobody wrote.',
};

/** Served by `ClientNote.client.vue` in the Nuxt playgrounds: rendered in the browser only. */
export const clientNote: Block & { text: string } = {
  _id: 'e2e-components-client-note',
  _schema: 'ClientNote',
  text: 'Rendered in the browser only.',
};

/** Has only `Chart.server.vue` in the Nuxt playgrounds, which `@localess/nuxt` skips with a warning. */
export const chart: Block & { title: string } = {
  _id: 'e2e-components-chart',
  _schema: 'Chart',
  title: 'A server component chart',
};

/**
 * Served by `RichText.vue` in the Nuxt playgrounds, a file Nuxt would otherwise register as `<LocalessRichText>`, the
 * name of the SDK's component that renders `Page`'s `content`.
 */
export const richTextBlock: Block & { text: string } = {
  _id: 'e2e-components-rich-text',
  _schema: 'RichText',
  text: 'A block named like the SDK component.',
};

const componentsPage: Page = {
  _id: 'e2e-components-page',
  _schema: 'Page',
  title: 'Components',
  description: 'Blocks that test how each playground finds a schema component.',
  blocks: [teaserCard, newBlock, clientNote, chart, richTextBlock],
  content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'The page rich text.' }] }] },
};

/** `components`: a page of blocks, published in English only, so other locales fall back to it. */
export const components: FixtureDocument = {
  id: IDS.components,
  kind: 'document',
  name: 'Components',
  slug: 'components',
  fullSlug: 'components',
  parentSlug: '',
  createdAt: CREATED,
  updatedAt: CREATED,
  publishedAt: CREATED,
  published: { en: componentsPage },
  draft: { en: componentsPage },
};

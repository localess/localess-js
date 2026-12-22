import type { ContentRichText } from '@localess/model';

import type { FixtureAsset, FixtureDocument, FixtureFolder } from '../types.mts';
import { IDS } from './ids.mts';
import { markdown, richText } from './rich-text.mts';
import type { Card, EdgeCases, Fields, Level, NestedPage, RichTextPage, Target, TargetRef } from './schemas.mts';

/*
 * The platform's "Contents (all fields)" test template (`contents_fields`, in the Localess repository's
 * apps/server/src/modules/spaces/templates/contents-fields.template.ts), served as published: the same schemas, values
 * and rules, so what the mock serves can be compared with a space created from that template. Its locales are en, de
 * and fr; the mock's other locales fall back to en, the template's default values. Then documents of our own for the
 * cases the template has no document for: `rich-text`, `fields/edge-cases`, `targets/delta` and `targets/draft-only`.
 */

const CREATED = '2026-12-10T09:00:00.000Z';
const PUBLISHED = '2026-12-10T09:05:00.000Z';

const TEMPLATE_LOCALES = ['en', 'de', 'fr'] as const;
type TemplateLocale = (typeof TEMPLATE_LOCALES)[number];

/** The template's value of each locale, `i` being 1, 2 and 3 for en, de and fr. */
function perLocale<T>(value: (locale: TemplateLocale, i: number) => T): Record<TemplateLocale, T> {
  return Object.fromEntries(TEMPLATE_LOCALES.map((locale, index) => [locale, value(locale, index + 1)])) as Record<TemplateLocale, T>;
}

function richTextParagraph(text: string): ContentRichText {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] };
}

function folder(id: string, name: string, slug: string): FixtureFolder {
  return { id, kind: 'folder', name, slug, fullSlug: slug, parentSlug: '', createdAt: CREATED, updatedAt: CREATED };
}

function document(
  id: string,
  name: string,
  fullSlug: string,
  data: Record<string, FixtureDocument['draft'][string]>,
  published = true
): FixtureDocument {
  const slashed = fullSlug.lastIndexOf('/');
  return {
    id,
    kind: 'document',
    name,
    slug: fullSlug.slice(slashed + 1),
    fullSlug,
    parentSlug: slashed === -1 ? '' : fullSlug.slice(0, slashed),
    createdAt: CREATED,
    updatedAt: CREATED,
    ...(published ? { publishedAt: PUBLISHED, published: data } : {}),
    draft: data,
  };
}

/** `targets`: the documents the field kinds point to. */
export const targetsFolder = folder(IDS.targetsFolder, 'Targets', 'targets');

/** `fields`: the documents with one field of every kind. */
export const fieldsFolder = folder(IDS.fieldsFolder, 'Fields', 'fields');

function target(id: string, name: string, slug: string): FixtureDocument {
  return document(
    id,
    name,
    `targets/${slug}`,
    perLocale((locale): Target => ({ _id: `e2e-target-${slug}`, _schema: 'target', title: `${name} (${locale})` }))
  );
}

/** `targets/alpha`, `targets/beta` and `targets/gamma`, the template's targets: a title per locale. */
export const alpha = target(IDS.alpha, 'Alpha', 'alpha');
export const beta = target(IDS.beta, 'Beta', 'beta');
export const gamma = target(IDS.gamma, 'Gamma', 'gamma');

/** `targets/delta`: references Gamma, which a reference to Delta leaves unresolved (one level only). */
export const delta = document(
  IDS.delta,
  'Delta',
  'targets/delta',
  perLocale((locale): TargetRef => ({
    _id: 'e2e-target-delta',
    _schema: 'targetref',
    title: `Delta (${locale})`,
    reference: { kind: 'reference', uri: IDS.gamma },
  }))
);

/** `targets/draft-only`: never published, so a published read resolves no link or reference to it. */
export const draftOnly = document(
  IDS.draftOnly,
  'Draft only',
  'targets/draft-only',
  { en: { _id: 'e2e-target-draft-only', _schema: 'target', title: 'Draft only (en)' } as Target },
  false
);

const plainBlock = (id: string, title: string): Card => ({ _id: id, _schema: 'cardplain', title });

/** `fields/plain` (`fieldsplain`): nothing translatable, the same value in every locale, with every kind of rich text and markdown. */
export const plainFields: Fields = {
  _id: 'e2e-fields-plain',
  _schema: 'fieldsplain',
  text: 'Plain text',
  textarea: 'Plain textarea',
  richtext: richText,
  markdown,
  number: 7,
  color: '#336699',
  date: '2026-01-15',
  datetime: '2026-01-15T09:30',
  boolean: true,
  option: 'green',
  options: ['red', 'blue'],
  link: { kind: 'link', type: 'url', target: '_blank', uri: 'https://example.com/plain' },
  reference: { kind: 'reference', uri: IDS.alpha },
  references: [
    { kind: 'reference', uri: IDS.alpha },
    { kind: 'reference', uri: IDS.beta },
  ],
  asset: { kind: 'asset', uri: IDS.redAsset },
  assets: [
    { kind: 'asset', uri: IDS.redAsset },
    { kind: 'asset', uri: IDS.readmeAsset },
  ],
  block: plainBlock('e2e-fields-plain-block', 'Plain block'),
  blocks: [plainBlock('e2e-fields-plain-block-1', 'Plain block 1'), plainBlock('e2e-fields-plain-block-2', 'Plain block 2')],
};

export const plain = document(IDS.plain, 'All fields (plain)', 'fields/plain', { en: plainFields });

const COLORS = ['#ff0000', '#00ff00', '#0000ff'];
const OPTION = ['red', 'green', 'blue'];
const OPTIONS = [['red'], ['red', 'green'], ['green', 'blue']];

/** `fields/translated` (`fieldsi18n`) in one locale: every value but the references and blocks' ids differs per locale. */
export const translatedFields = perLocale((locale, i): Fields => ({
  _id: 'e2e-fields-translated',
  _schema: 'fieldsi18n',
  text: `Text (${locale})`,
  textarea: `Textarea (${locale})`,
  richtext: richTextParagraph(`Rich text (${locale})`),
  markdown: `**Markdown** (${locale})`,
  number: 10 * i,
  color: COLORS[i - 1],
  date: `2026-0${i}-01`,
  datetime: `2026-0${i}-01T12:00`,
  boolean: i !== 2,
  option: OPTION[i - 1],
  options: OPTIONS[i - 1],
  link:
    locale === 'en'
      ? { kind: 'link', type: 'url', target: '_blank', uri: 'https://example.com/en' }
      : { kind: 'link', type: 'content', target: '_self', uri: locale === 'de' ? IDS.beta : IDS.gamma },
  reference: { kind: 'reference', uri: IDS.alpha },
  references: [
    { kind: 'reference', uri: IDS.alpha },
    { kind: 'reference', uri: IDS.beta },
  ],
  asset: { kind: 'asset', uri: locale === 'en' ? IDS.redAsset : IDS.blueAsset },
  assets:
    locale === 'en'
      ? [
          { kind: 'asset', uri: IDS.redAsset },
          { kind: 'asset', uri: IDS.blueAsset },
        ]
      : locale === 'de'
        ? [{ kind: 'asset', uri: IDS.blueAsset }]
        : [{ kind: 'asset', uri: IDS.readmeAsset }],
  block: { _id: 'e2e-fields-translated-block', _schema: 'card', title: `Block (${locale})` },
  blocks: [
    { _id: 'e2e-fields-translated-block-1', _schema: 'card', title: `Block 1 (${locale})` },
    { _id: 'e2e-fields-translated-block-2', _schema: 'card', title: `Block 2 (${locale})` },
  ],
}));

export const translated = document(IDS.translated, 'All fields (translated)', 'fields/translated', translatedFields);

function level(n: number, locale: TemplateLocale): Level {
  return {
    _id: `e2e-nested-level${n}`,
    _schema: `level${n}` as Level['_schema'],
    title: `Level ${n} (${locale})`,
    ...(n < 5 ? { child: level(n + 1, locale) } : {}),
  };
}

/** `nested` (`nestedpage`): five levels of blocks, each in the previous one's `child`. */
export const nested = document(
  IDS.nested,
  'Nested page',
  'nested',
  perLocale((locale): NestedPage => ({
    _id: 'e2e-nested-page',
    _schema: 'nestedpage',
    title: `Nested page (${locale})`,
    child: level(1, locale),
  }))
);

const richTextPageFields: RichTextPage = { _id: 'e2e-rich-text-page', _schema: 'rich-text-page', richtext: richText, markdown };

/** `rich-text` (`rich-text-page`): every kind of rich text and markdown, the same in every locale. */
export const richTextPage = document(IDS.richText, 'Rich text', 'rich-text', { en: richTextPageFields });

/**
 * `fields/edge-cases` (`edgecases`): what a link, reference or asset field holds when the CDN has nothing to resolve.
 * Its `empty*` fields were left empty in the editor, so they are not there: Localess leaves an empty link, reference or
 * asset field out of what it serves (`isEmptyPointer` in its `packages/shared/src/content.ts`).
 */
export const edgeCasesFields: EdgeCases = {
  _id: 'e2e-fields-edge-cases',
  _schema: 'edgecases',
  title: 'Edge cases',
  folderLink: { kind: 'link', type: 'content', target: '_self', uri: IDS.targetsFolder },
  unpublishedLink: { kind: 'link', type: 'content', target: '_self', uri: IDS.draftOnly },
  deletedLink: { kind: 'link', type: 'content', target: '_self', uri: IDS.deletedDocument },
  unpublishedReference: { kind: 'reference', uri: IDS.draftOnly },
  deletedReference: { kind: 'reference', uri: IDS.deletedDocument },
  nestedReference: { kind: 'reference', uri: IDS.delta },
  deletedAsset: { kind: 'asset', uri: IDS.deletedAsset },
};

export const edgeCases = document(IDS.edgeCases, 'Edge cases', 'fields/edge-cases', { en: edgeCasesFields });

/**
 * `fields/edge-cases-legacy`: the same document as published before Localess left empty fields out, which it serves
 * until it is published again. An empty field is an object whose `uri` is missing (never touched; a link's type is then
 * the editor's default, `url`) or `null` (picked, then cleared).
 */
export const edgeCasesLegacyFields: EdgeCases = {
  ...edgeCasesFields,
  _id: 'e2e-fields-edge-cases-legacy',
  title: 'Edge cases (published before empty fields were left out)',
  emptyLink: { kind: 'link', type: 'url', target: '_self' },
  emptyContentLink: { kind: 'link', type: 'content', target: '_self', uri: null },
  emptyReference: { kind: 'reference' },
  emptyAsset: { kind: 'asset', uri: null },
};

export const edgeCasesLegacy: FixtureDocument = {
  ...document(IDS.edgeCasesLegacy, 'Edge cases (legacy)', 'fields/edge-cases-legacy', { en: edgeCasesLegacyFields }),
  createdAt: '2026-11-02T09:00:00.000Z',
  updatedAt: '2026-11-02T09:00:00.000Z',
  publishedAt: '2026-11-02T09:05:00.000Z',
};

function bytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

const RED_PNG = bytes(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAQElEQVR42u3PQQ0AAAgEoNP+nbWCXzdoQE1+6wgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIHC36dwFfYw5C7wAAAABJRU5ErkJggg=='
);
const BLUE_JPEG = bytes(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAgACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD896KKK/1TPhwooooAKKKKACiiigD/2Q=='
);
const README_TXT = new TextEncoder().encode('Localess test file.\n');

/** The template's files: a 64×48 PNG, a 32×32 JPEG and a text file. */
export const redAsset: FixtureAsset = {
  uri: IDS.redAsset,
  metadata: { id: IDS.redAsset, name: 'red', extension: '.png', type: 'image/png', width: 64, height: 48, size: RED_PNG.byteLength },
  bytes: RED_PNG,
};

export const blueAsset: FixtureAsset = {
  uri: IDS.blueAsset,
  metadata: { id: IDS.blueAsset, name: 'blue', extension: '.jpg', type: 'image/jpeg', width: 32, height: 32, size: BLUE_JPEG.byteLength },
  bytes: BLUE_JPEG,
};

export const readmeAsset: FixtureAsset = {
  uri: IDS.readmeAsset,
  metadata: { id: IDS.readmeAsset, name: 'readme', extension: '.txt', type: 'text/plain', size: README_TXT.byteLength },
  bytes: README_TXT,
};

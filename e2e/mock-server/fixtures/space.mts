import type { FixtureAsset, FixtureSpace } from '../types.mts';
import { archiveFolder, blogFolder, firstPost, helloWorldPost, upcomingPost } from './blog.mts';
import { components } from './components.mts';
import {
  alpha,
  beta,
  blueAsset,
  delta,
  draftOnly,
  edgeCases,
  edgeCasesLegacy,
  fieldsFolder,
  gamma,
  nested,
  plain,
  readmeAsset,
  redAsset,
  richTextPage,
  targetsFolder,
  translated,
} from './fields.mts';
import { home } from './home.mts';
import { IDS } from './ids.mts';
import { schemaExports } from './schema-exports.mts';

/** A 1×1 transparent PNG. */
const PIXEL_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='),
  char => char.charCodeAt(0)
);

/** An image with an alt text, in the `hero` of the blog post. */
export const heroAsset: FixtureAsset = {
  uri: IDS.heroAsset,
  metadata: {
    id: IDS.heroAsset,
    name: 'hero',
    extension: '.png',
    type: 'image/png',
    alt: 'Localess hero image',
    width: 1,
    height: 1,
    size: PIXEL_PNG.byteLength,
  },
  bytes: PIXEL_PNG,
};

/** The names of the playgrounds' locales, in each locale: the header's links. */
export const localeNames: Record<string, Record<string, string>> = {
  en: { en: 'English', fr: 'French', de: 'German', es: 'Spanish', ro: 'Romanian', ru: 'Russian' },
  de: { en: 'Englisch', fr: 'Französisch', de: 'Deutsch', es: 'Spanisch', ro: 'Rumänisch', ru: 'Russisch' },
  ro: { en: 'Engleză', fr: 'Franceză', de: 'Germană', es: 'Spaniolă', ro: 'Română', ru: 'Rusă' },
  ru: { en: 'Английский', fr: 'Французский', de: 'Немецкий', es: 'Испанский', ro: 'Румынский', ru: 'Русский' },
  fr: { en: 'Anglais', fr: 'Français', de: 'Allemand', es: 'Espagnol', ro: 'Roumain', ru: 'Russe' },
  es: { en: 'Inglés', fr: 'Francés', de: 'Alemán', es: 'Español', ro: 'Rumano', ru: 'Ruso' },
};

const localeKeys = (names: Record<string, string>, suffix = '') =>
  Object.fromEntries(Object.entries(names).map(([id, name]) => [`locale.${id}`, `${name}${suffix}`]));

const words = {
  en: { car: 'Car', hello: 'Hello', simple: 'Simple' },
  de: { car: 'Auto', hello: 'Hallo', simple: 'Einfach' },
  ro: { car: 'Mașină', hello: 'Salut', simple: 'Simplu' },
  ru: { car: 'Машина', hello: 'Привет', simple: 'Простой' },
  fr: { car: 'Voiture', hello: 'Bonjour', simple: 'Simple' },
  es: { car: 'Coche', hello: 'Hola', simple: 'Sencillo' },
};

const translations = Object.fromEntries(
  Object.entries(words).map(([locale, values]) => [locale, { ...values, ...localeKeys(localeNames[locale]) }])
);

/**
 * Any Preview token, not only the fixture's: what the leak checks look for in what a browser loads or requests. It
 * matches the platform's shape, `prv_` and 38 letters or digits.
 */
export const ANY_PREVIEW_TOKEN = /(?<![A-Za-z0-9_])prv_[A-Za-z0-9]{38}(?![A-Za-z0-9])/;

/** A token of any type, for the playgrounds whose browser is given none. */
export const ANY_TOKEN = /(?<![A-Za-z0-9_])(?:pub|prv|mgt)_[A-Za-z0-9]{38}(?![A-Za-z0-9])/;

/** A token that is secret: Preview or Management. No browser is given one, whatever the playground. */
export const ANY_SECRET_TOKEN = /(?<![A-Za-z0-9_])(?:prv|mgt)_[A-Za-z0-9]{38}(?![A-Za-z0-9])/;

/**
 * The mock space. Its id and tokens are made up: they exist only here, so CI and the playgrounds need no real
 * credentials.
 */
export const space: FixtureSpace = {
  id: 'e2e-space',
  name: 'E2E space',
  createdAt: '2025-04-17T07:58:46.492Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
  publicToken: 'pub_E2ePublicToken000000000000000000000000',
  previewToken: 'prv_E2ePreviewToken00000000000000000000000',
  managementToken: 'mgt_E2eManagementToken00000000000000000000',
  locales: ['en', 'de', 'ro', 'ru', 'fr', 'es'],
  defaultLocale: 'en',
  folders: [blogFolder, archiveFolder, targetsFolder, fieldsFolder],
  documents: [
    home,
    helloWorldPost,
    firstPost,
    upcomingPost,
    components,
    alpha,
    beta,
    gamma,
    delta,
    draftOnly,
    plain,
    translated,
    nested,
    richTextPage,
    edgeCases,
    edgeCasesLegacy,
  ],
  assets: [heroAsset, redAsset, blueAsset, readmeAsset],
  schemas: schemaExports,
  translations: {
    published: translations,
    draft: Object.fromEntries(
      Object.entries(translations).map(([locale, values]) => [
        locale,
        { ...values, ...localeKeys(localeNames[locale], ' (draft)'), draftOnly: `${values.hello} (draft)` },
      ])
    ),
    publishedAt: '2026-08-31T15:39:39.469Z',
    draftAt: '2026-09-01T08:00:00.000Z',
  },
};

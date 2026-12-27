import type { AssetMetadata, ContentData, ContentMetadata, SchemaExport, Translations } from '@localess/model';

/** A folder of the mock space. Folders are listed by `links`, never served as content. */
export type FixtureFolder = Omit<ContentMetadata, 'kind' | 'publishedAt'> & {
  kind: 'folder';
};

/**
 * A document of the mock space, its data per locale. A locale it lacks falls back to the space's default locale, as the
 * Localess API does. A document without `published` has never been published: it exists only as a draft.
 */
export type FixtureDocument = Omit<ContentMetadata, 'kind'> & {
  kind: 'document';
  published?: Record<string, ContentData>;
  draft: Record<string, ContentData>;
};

/** An asset of the mock space: its metadata, and the bytes every rendition, `original` and `download` serve. */
export type FixtureAsset = {
  uri: string;
  metadata: AssetMetadata;
  bytes: Uint8Array;
};

/** Everything the mock server answers from. */
export type FixtureSpace = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Reads published content and translations. */
  publicToken: string;
  /** Reads drafts as well, as the Visual Editor does. */
  previewToken: string;
  /** Reads and writes on the Management API, as `@localess/cli` does. */
  managementToken: string;
  locales: string[];
  defaultLocale: string;
  folders: FixtureFolder[];
  documents: FixtureDocument[];
  assets: FixtureAsset[];
  /** The schemas, as the Management API exports them. */
  schemas: SchemaExport[];
  translations: {
    published: Record<string, Translations>;
    /** The values stored per locale. A key a locale lacks is served with the default locale's value. */
    draft: Record<string, Translations>;
    /** When the published translations were built: their `cv`. */
    publishedAt: string;
    /** When the draft translations were built: their `cv`. */
    draftAt: string;
  };
};

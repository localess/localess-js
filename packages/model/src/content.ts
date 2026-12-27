import { Assets } from './assets.js';
import { ContentData } from './content-data.js';
import { ContentMetadata } from './content-metadata.js';
import { Links } from './links.js';
import { References } from './references.js';

/**
 * Content defines a shared object for all possible Content Types.
 */
export type Content<T extends ContentData = ContentData> = ContentMetadata & {
  /**
   * Always `document`: the content endpoints (`getContentBySlug`, `getContentById`, resolved
   * `references`) serve documents only. Folders appear only in {@link Links} and `getLinks()`, as
   * {@link ContentMetadata}.
   */
  kind: 'document';
  /**
   * Locale this content was served at.
   *
   * This is the locale the API actually resolved to, which is not necessarily the one requested —
   * when the requested locale does not exist in the space, the API falls back to the space's
   * `defaultLocale`. Read this rather than assuming the requested value came back.
   *
   * Note this is on `Content` and deliberately not on {@link ContentMetadata}: the latter types
   * {@link Links} and `getLinks()` results, which carry no locale.
   */
  locale: string;
  /**
   * Content Data
   */
  data?: T;
  /**
   * All links used in the content: `{}` when there are none, absent when the fetch had no `resolveLink`.
   */
  links?: Links;
  /**
   * All references used in the content: `{}` when there are none, absent when the fetch had no `resolveReference`.
   */
  references?: References;
  /**
   * All assets used in the content: `{}` when there are none, absent when the fetch had no `resolveAsset`.
   */
  assets?: Assets;
};

import { ContentMetadata } from './content-metadata.js';

/**
 * Key-Value Object. Where Key is a Unique identifier for the Content object and Value is Content Metadata.
 *
 * A lookup can miss: the key is absent when the linked document was deleted, is not published (unless the
 * draft version was fetched), or `resolveLink` was not requested, so check the result
 * before using it. Iterating the map (`Object.values`, `Object.entries`) yields only present values.
 * With `noUncheckedIndexedAccess` enabled in your `tsconfig.json`, TypeScript types a lookup as
 * `ContentMetadata | undefined` and keeps iteration non-optional.
 */
export type Links = {
  [key: string]: ContentMetadata;
};

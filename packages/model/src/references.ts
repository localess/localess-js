import { Content } from './content.js';

/**
 * Key-Value Object. Where Key is a Unique identifier for the Content object and Value is Content.
 *
 * Which fields a value actually carries depends on the endpoint that produced the map — see the
 * JSDoc on the parameter that requested it, e.g. `ContentFetchParams.resolveReference`.
 *
 * A lookup can miss: the key is absent when the referenced document was deleted, has no published
 * version in the served locale (references do not fall back to the default locale; a draft fetch reads
 * drafts instead), or `resolveReference` was not requested, so check the result
 * before using it. Iterating the map (`Object.values`, `Object.entries`) yields only present values.
 * With `noUncheckedIndexedAccess` enabled in your `tsconfig.json`, TypeScript types a lookup as
 * `Content | undefined` and keeps iteration non-optional.
 */
export type References = {
  [key: string]: Content;
};

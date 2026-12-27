import type { Content } from './content.js';
import type { ContentData } from './content-data.js';
import type { ContentReference } from './content-reference.js';
import type { References } from './references.js';

/**
 * Looks up the document a `reference` field points to.
 *
 * @typeParam T - The referenced document's schema type, so `data` is typed: `findReference<Author>(…)?.data`.
 * @param references - The `references` map a content fetch with `resolveReference: true` returns.
 * @param reference - The reference a `reference` field holds; `undefined` for an empty optional field.
 * @returns The referenced document, or `undefined` when the field is empty, `references` is missing, or it does not
 *   hold the document: deleted, not published in the served locale, or `resolveReference` was not requested.
 */
export function findReference<T extends ContentData = ContentData>(
  references: References | undefined,
  reference: ContentReference | undefined
): Content<T> | undefined {
  if (!references || !reference || !Object.hasOwn(references, reference.uri)) return undefined;
  return references[reference.uri] as Content<T>;
}

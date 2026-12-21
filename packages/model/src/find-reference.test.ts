import { describe, expect, it } from 'vitest';

import type { Content } from './content.js';
import type { ContentData } from './content-data.js';
import { findReference } from './find-reference.js';
import type { References } from './references.js';

type Author = ContentData & { name: string };

const author = { id: 'a1', data: { _id: 'd1', _schema: 'Author', name: 'Ada' } } as Content<Author>;
const references: References = { a1: author };

describe('findReference', () => {
  it('returns the referenced document, typed by the generic', () => {
    const found = findReference<Author>(references, { kind: 'reference', uri: 'a1' });

    expect(found?.data?.name).toBe('Ada');
  });

  it('returns undefined for a document the map does not hold', () => {
    expect(findReference(references, { kind: 'reference', uri: 'missing' })).toBeUndefined();
  });

  it('returns undefined without a map, or for an empty field', () => {
    expect(findReference(undefined, { kind: 'reference', uri: 'a1' })).toBeUndefined();
    expect(findReference(references, undefined)).toBeUndefined();
  });

  it('returns undefined for a uri that names an Object.prototype member', () => {
    expect(findReference(references, { kind: 'reference', uri: 'constructor' })).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';

import { dotToNestedObject } from '../../utils';
import { flattenNested } from './read-translations-file';

describe('flattenNested', () => {
  it('joins keys with dots and keeps leaves as they are', () => {
    expect(flattenNested({ a: { b: 'B', n: 1, nil: null, list: ['x'] }, top: 'T', empty: {} })).toEqual({
      'a.b': 'B',
      'a.n': 1,
      'a.nil': null,
      'a.list': ['x'],
      top: 'T',
    });
  });

  it('keeps a __proto__ key as a key', () => {
    const flat = flattenNested(JSON.parse('{"__proto__":"x","a":{"b":"B"}}'));
    expect(Object.keys(flat)).toEqual(['__proto__', 'a.b']);
    expect(JSON.stringify(flattenNested(JSON.parse('{"__proto__":{"x":"X"}}')))).toBe('{"__proto__.x":"X"}');
  });

  it('reads back what `pull -f nested` writes, and the reverse', () => {
    const flat = { 'a.b': '1', 'a.c': '2', 'nav.home': 'Home', 'nav.about': 'About' };
    expect(flattenNested(dotToNestedObject(flat))).toEqual(flat);

    const nested = { a: { b: '1', c: '2' }, nav: { home: 'Home', about: 'About' } };
    expect(dotToNestedObject(flattenNested(nested) as Record<string, string>)).toEqual(nested);
  });
});

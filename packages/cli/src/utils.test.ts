import { describe, expect, it } from 'vitest';

import { dotToNestedObject, isPlainObject, pluralize, printable, sortObjectKeys, toNestedTranslations } from './utils';

describe('sortObjectKeys', () => {
  it('should sort top-level keys alphabetically', () => {
    const input = { b: '2', a: '1', c: '3' };
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'b', 'c']);
    expect(result).toEqual({ a: '1', b: '2', c: '3' });
  });

  it('should recursively sort nested object keys', () => {
    const input = { z: { b: '2', a: '1' }, a: { y: 'y', x: 'x' } };
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'z']);
    expect(Object.keys(result['a'] as object)).toEqual(['x', 'y']);
    expect(Object.keys(result['z'] as object)).toEqual(['a', 'b']);
  });

  it('should not sort array values', () => {
    const input = { b: ['z', 'a'], a: 'value' } as unknown as Record<string, unknown>;
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'b']);
    expect(result['b']).toEqual(['z', 'a']);
  });

  it('should handle an empty object', () => {
    expect(sortObjectKeys({})).toEqual({});
  });

  it('should handle already sorted keys', () => {
    const input = { a: '1', b: '2', c: '3' };
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'b', 'c']);
  });

  it('should preserve null values without recursing into them', () => {
    const input = { b: null, a: 'value' } as unknown as Record<string, unknown>;
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'b']);
    expect(result['b']).toBeNull();
  });

  it('should sort keys at 3 levels deep', () => {
    const input = {
      z: { d: { beta: '1', alpha: '2' }, c: 'c' },
      a: { f: 'f', e: { two: '2', one: '1' } },
    };
    const result = sortObjectKeys(input);
    expect(Object.keys(result)).toEqual(['a', 'z']);
    expect(Object.keys(result['a'] as object)).toEqual(['e', 'f']);
    expect(Object.keys((result['a'] as Record<string, unknown>)['e'] as object)).toEqual(['one', 'two']);
    expect(Object.keys(result['z'] as object)).toEqual(['c', 'd']);
    expect(Object.keys((result['z'] as Record<string, unknown>)['d'] as object)).toEqual(['alpha', 'beta']);
  });

  it('should sort keys at 4 levels deep', () => {
    const input = {
      root: {
        z: { d: { beta: 'b', alpha: 'a' }, c: 'c' },
        a: { f: 'f', e: 'e' },
      },
    };
    const result = sortObjectKeys(input);
    const root = result['root'] as Record<string, unknown>;
    expect(Object.keys(root)).toEqual(['a', 'z']);
    const z = root['z'] as Record<string, unknown>;
    expect(Object.keys(z)).toEqual(['c', 'd']);
    expect(Object.keys(z['d'] as object)).toEqual(['alpha', 'beta']);
  });
});

describe('dotToNestedObject', () => {
  it('should convert a flat dot-notation object to nested', () => {
    const input = { 'a.b': '1', 'a.c': '2' };
    expect(dotToNestedObject(input)).toEqual({ a: { b: '1', c: '2' } });
  });

  it('should handle keys without dots as top-level properties', () => {
    const input = { hello: 'world', foo: 'bar' };
    expect(dotToNestedObject(input)).toEqual({ hello: 'world', foo: 'bar' });
  });

  it('should handle deeply nested keys', () => {
    const input = { 'a.b.c.d': 'deep' };
    expect(dotToNestedObject(input)).toEqual({ a: { b: { c: { d: 'deep' } } } });
  });

  it('should merge keys sharing the same prefix', () => {
    const input = { 'nav.home': 'Home', 'nav.about': 'About', 'nav.contact': 'Contact' };
    expect(dotToNestedObject(input)).toEqual({ nav: { home: 'Home', about: 'About', contact: 'Contact' } });
  });

  it('should handle an empty object', () => {
    expect(dotToNestedObject({})).toEqual({});
  });

  it('should handle mixed flat and nested keys', () => {
    const input = { 'a.b': '1', c: '2' };
    expect(dotToNestedObject(input)).toEqual({ a: { b: '1' }, c: '2' });
  });
});

describe('sortObjectKeys + dotToNestedObject combined', () => {
  it('should produce a sorted nested object', () => {
    const flat = { 'b.y': '1', 'b.x': '2', 'a.z': '3', 'a.w': '4' };
    const result = sortObjectKeys(dotToNestedObject(flat));
    expect(Object.keys(result)).toEqual(['a', 'b']);
    expect(Object.keys(result['a'] as object)).toEqual(['w', 'z']);
    expect(Object.keys(result['b'] as object)).toEqual(['x', 'y']);
  });

  it('should produce a sorted flat object', () => {
    const flat = { z: 'last', a: 'first', m: 'middle' };
    const result = sortObjectKeys(flat);
    expect(Object.keys(result)).toEqual(['a', 'm', 'z']);
  });
});

describe('toNestedTranslations', () => {
  it('nests keys without collisions and drops nothing', () => {
    expect(toNestedTranslations({ 'nav.home': 'Home', title: 'T' })).toEqual({
      nested: { nav: { home: 'Home' }, title: 'T' },
      dropped: [],
    });
  });

  it('keeps child keys and drops a parent value', () => {
    expect(toNestedTranslations({ button: 'Button', 'button.save': 'Save' })).toEqual({
      nested: { button: { save: 'Save' } },
      dropped: ['button'],
    });
  });

  it('drops every parent in a chain, whatever the key order', () => {
    expect(toNestedTranslations({ 'a.b.c': 'C', a: 'A', 'a.b': 'B' })).toEqual({ nested: { a: { b: { c: 'C' } } }, dropped: ['a', 'a.b'] });
  });

  it('does not treat a shared prefix without a dot as a parent', () => {
    expect(toNestedTranslations({ nav: 'N', navbar: 'B' })).toEqual({ nested: { nav: 'N', navbar: 'B' }, dropped: [] });
  });
});

describe('pluralize', () => {
  it('counts with the noun in the right number', () => {
    expect([0, 1, 2].map(count => pluralize(count, 'schema'))).toEqual(['0 schemas', '1 schema', '2 schemas']);
  });
});

describe('printable', () => {
  it('puts text on one line, without escape sequences or a turned reading direction', () => {
    expect(printable('Home\u001b[2K\u001b[1A\u0007\r\nline\u009b31m \u202eevil')).toBe('Home [2K [1A line 31m  evil');
    expect(printable('Über uns — 価格 🎉')).toBe('Über uns — 価格 🎉');
  });
});

describe('isPlainObject', () => {
  it('accepts objects only', () => {
    expect(isPlainObject({})).toBe(true);
    expect([[], 'text', 1, null, undefined].some(isPlainObject)).toBe(false);
  });
});

// Translation keys may be named like Object.prototype members (`toString.label`, `constructor.prototype.x`): they
// must nest as plain keys, never reach the inherited ones (or Object.prototype itself).
describe('keys named like Object.prototype members', () => {
  it('dotToNestedObject nests them as own keys and leaves Object.prototype alone', () => {
    const nested = dotToNestedObject({ 'toString.label': 'Label', 'constructor.prototype.polluted': 'yes', hasOwnProperty: 'Own' });
    expect(JSON.parse(JSON.stringify(nested))).toEqual({
      toString: { label: 'Label' },
      constructor: { prototype: { polluted: 'yes' } },
      hasOwnProperty: 'Own',
    });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('dotToNestedObject and sortObjectKeys keep a "__proto__" key as a key', () => {
    const nested = sortObjectKeys(dotToNestedObject({ '__proto__.x': 'X', a: 'A' }));
    expect(JSON.stringify(nested)).toBe('{"__proto__":{"x":"X"},"a":"A"}');
  });

  it('toNestedTranslations keeps them, as `pull -f nested` writes them', () => {
    const { nested, dropped } = toNestedTranslations(JSON.parse('{"__proto__":"P","toString.label":"L"}'));
    expect(JSON.stringify(nested)).toBe('{"__proto__":"P","toString":{"label":"L"}}');
    expect(dropped).toEqual([]);
  });
});

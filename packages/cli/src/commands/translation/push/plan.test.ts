import { describe, expect, it } from 'vitest';

import { TranslationUpdateType } from '../../../models';
import { findLongValues, findValueProblems, flattenNested, isPlainObject, isTranslationKey, planPush, requestBytes } from './plan';

describe('planPush', () => {
  const keys = ['a.one', 'a.two', 'old.key'];
  const values = { 'a.one': 'One' };

  it('add-missing: keys the space lacks, in file order', () => {
    expect(planPush(TranslationUpdateType.ADD_MISSING, { 'z.new': 'Z', 'a.one': 'x', 'b.new': 'New' }, { keys })).toEqual([
      'z.new',
      'b.new',
    ]);
  });

  it('update-existing: existing keys with a different or missing value', () => {
    expect(planPush(TranslationUpdateType.UPDATE_EXISTING, { 'a.one': 'One', 'a.two': 'Two', 'b.new': 'x' }, { keys, values })).toEqual([
      'a.two',
    ]);
    expect(planPush(TranslationUpdateType.UPDATE_EXISTING, { 'a.one': 'Changed' }, { keys, values })).toEqual(['a.one']);
  });

  it('delete-missing-key: space keys absent from the file, in the space order', () => {
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.two': 'y' }, { keys })).toEqual(['a.one', 'old.key']);
  });

  it('plans nothing when the file and the space agree', () => {
    expect(planPush(TranslationUpdateType.ADD_MISSING, { 'a.one': 'x' }, { keys })).toEqual([]);
    expect(planPush(TranslationUpdateType.UPDATE_EXISTING, { 'a.one': 'One' }, { keys, values })).toEqual([]);
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.one': 'x', 'a.two': 'y', 'old.key': 'z' }, { keys })).toEqual([]);
  });
});

describe('findValueProblems', () => {
  it('names values that are empty or not strings, in file order', () => {
    expect(findValueProblems({ ok: 'x', empty: '', num: 1, obj: {}, nil: null })).toEqual(['empty', 'num', 'obj', 'nil']);
    expect(findValueProblems({ ok: 'x' })).toEqual([]);
  });
});

describe('isTranslationKey', () => {
  it.each(['nav.home', 'a1', 'Btn_ok-label.v2', 'x'.repeat(150)])('accepts %s', key => {
    expect(isTranslationKey(key)).toBe(true);
  });

  it.each(['', 'a', 'has space', 'trailing.', '1st', '.dot', 'ünicode', 'x'.repeat(151)])('refuses %j', key => {
    expect(isTranslationKey(key)).toBe(false);
  });
});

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
});

describe('isPlainObject', () => {
  it('accepts objects only', () => {
    expect(isPlainObject({})).toBe(true);
    expect([[], 'text', 1, null, undefined].some(isPlainObject)).toBe(false);
  });
});

describe('flattenNested and __proto__', () => {
  it('keeps a __proto__ key as a key', () => {
    const flat = flattenNested(JSON.parse('{"__proto__":"x","a":{"b":"B"}}'));
    expect(Object.keys(flat)).toEqual(['__proto__', 'a.b']);
  });
});

describe('findLongValues / requestBytes', () => {
  it('names values over 10 000 characters', () => {
    expect(findLongValues({ ok: 'x'.repeat(10_000), long: 'x'.repeat(10_001) })).toEqual(['long']);
  });
  it('counts UTF-8 bytes of the JSON body', () => {
    expect(requestBytes({ values: { k: 'ä' } })).toBe(Buffer.byteLength('{"values":{"k":"ä"}}'));
  });
});

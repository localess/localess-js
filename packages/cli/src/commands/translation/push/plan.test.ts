import { describe, expect, it } from 'vitest';

import { TranslationUpdateType } from '../../../models';
import { findLongValues, findValueProblems, isTranslationKey, keysWithoutValue, parentKeys, planPush, requestBytes } from './plan';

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

  it('delete-missing-key: space keys absent from the file that have a value in its locale, in the space order', () => {
    const stored = { 'old.key': 'Old', 'a.one': 'One', 'a.two': 'Two' };
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.two': 'y' }, { keys, values: stored })).toEqual(['a.one', 'old.key']);
  });

  // `pull` leaves a key with no value in the locale out of the file, so the push would delete it, and with it every
  // other locale's value, though nobody removed it.
  it('delete-missing-key: never plans a key with no value in the locale', () => {
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.one': 'One' }, { keys, values })).toEqual([]);
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.one': 'One' }, { keys })).toEqual([]);
  });

  it('plans nothing when the file and the space agree', () => {
    expect(planPush(TranslationUpdateType.ADD_MISSING, { 'a.one': 'x' }, { keys })).toEqual([]);
    expect(planPush(TranslationUpdateType.UPDATE_EXISTING, { 'a.one': 'One' }, { keys, values })).toEqual([]);
    expect(planPush(TranslationUpdateType.DELETE_MISSING_KEY, { 'a.one': 'x', 'a.two': 'y', 'old.key': 'z' }, { keys, values })).toEqual(
      []
    );
  });
});

describe('parentKeys', () => {
  it('names the keys that are a parent of a file key at any depth, in their order', () => {
    expect(parentKeys(['old.key', 'a', 'a.b', 'button'], { 'a.b.c': 'x', 'button.save': 'Save' })).toEqual(['a', 'a.b', 'button']);
  });

  it('needs a whole segment: "a" is no parent of "ab.c", nor a key of itself', () => {
    expect(parentKeys(['a', 'ab', 'ab.c'], { 'ab.c': 'x' })).toEqual(['ab']);
  });
});

describe('keysWithoutValue', () => {
  it('names the space keys absent from the file with no value in its locale, in the space order', () => {
    expect(keysWithoutValue({ 'a.one': 'One' }, { keys: ['old.key', 'a.one', 'a.two'], values: { 'a.one': 'One' } })).toEqual([
      'old.key',
      'a.two',
    ]);
  });

  it('leaves out keys the file has, even without a stored value', () => {
    expect(keysWithoutValue({ 'a.two': 'Two' }, { keys: ['a.two'], values: {} })).toEqual([]);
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

describe('findLongValues / requestBytes', () => {
  it('names values over 10 000 characters', () => {
    expect(findLongValues({ ok: 'x'.repeat(10_000), long: 'x'.repeat(10_001) })).toEqual(['long']);
  });
  it('counts UTF-8 bytes of the JSON body', () => {
    expect(requestBytes({ values: { k: 'ä' } })).toBe(Buffer.byteLength('{"values":{"k":"ä"}}'));
  });
});

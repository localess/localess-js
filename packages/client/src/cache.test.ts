import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Cache, NoCache, TTLCache } from './cache.js';

describe('Cache', () => {
  it('stores and retrieves values', () => {
    const cache = new Cache<string>();
    cache.set('key', 'value');
    expect(cache.get('key')).toBe('value');
    expect(cache.has('key')).toBe(true);
  });

  it('returns undefined for missing keys', () => {
    const cache = new Cache<string>();
    expect(cache.get('missing')).toBeUndefined();
    expect(cache.has('missing')).toBe(false);
  });
});

describe('NoCache', () => {
  it('never stores anything', () => {
    const cache = new NoCache<string>();
    cache.set('key', 'value');
    expect(cache.get('key')).toBeUndefined();
    expect(cache.has('key')).toBe(false);
  });
});

describe('TTLCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('defaults to a 5 minute TTL', () => {
    const cache = new TTLCache<string>();
    cache.set('key', 'value');

    vi.advanceTimersByTime(299_999);
    expect(cache.has('key')).toBe(true);

    vi.advanceTimersByTime(2);
    expect(cache.has('key')).toBe(false);
  });

  it('respects a custom TTL', () => {
    const cache = new TTLCache<string>(1000);
    cache.set('key', 'value');

    vi.advanceTimersByTime(999);
    expect(cache.get('key')).toBe('value');

    vi.advanceTimersByTime(2);
    expect(cache.get('key')).toBeUndefined();
  });

  it('removes expired entries on access', () => {
    const cache = new TTLCache<string>(1000);
    cache.set('key', 'value');
    vi.advanceTimersByTime(1001);

    expect(cache.get('key')).toBeUndefined();
    // Second access confirms the entry was deleted, not just skipped.
    expect(cache.has('key')).toBe(false);
  });

  it('returns undefined for keys that were never set', () => {
    const cache = new TTLCache<string>();
    expect(cache.get('missing')).toBeUndefined();
    expect(cache.has('missing')).toBe(false);
  });

  // Entries expired and never read again (a locale or slug requested once) must not pile up.
  it('drops expired entries when a new one is stored, read again or not', () => {
    const cache = new TTLCache<string>(1000);
    cache.set('en', 'a');
    cache.set('xx', 'b');
    vi.advanceTimersByTime(1001);

    cache.set('de', 'c');

    expect(cache.size).toBe(1);
    expect(cache.get('de')).toBe('c');
  });

  it('holds at most maxEntries, dropping the oldest first', () => {
    const cache = new TTLCache<string>(60_000, 3);
    for (const key of ['a', 'b', 'c', 'd']) cache.set(key, key);

    expect(cache.size).toBe(3);
    expect(cache.has('a')).toBe(false);
    expect(['b', 'c', 'd'].map(key => cache.get(key))).toEqual(['b', 'c', 'd']);
  });

  it('counts a re-set key as new, so it is not dropped as the oldest', () => {
    const cache = new TTLCache<string>(60_000, 2);
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('a', '3');
    cache.set('c', '4');

    expect(cache.get('a')).toBe('3');
    expect(cache.has('b')).toBe(false);
  });

  it('refreshes the TTL of a re-set key', () => {
    const cache = new TTLCache<string>(1000);
    cache.set('a', '1');
    vi.advanceTimersByTime(800);
    cache.set('a', '2');
    vi.advanceTimersByTime(800);

    expect(cache.get('a')).toBe('2');
  });

  it('caps at 1000 entries by default', () => {
    const cache = new TTLCache<number>();
    for (let i = 0; i < 1500; i++) cache.set(`locale-${i}`, i);

    expect(cache.size).toBe(1000);
    expect(cache.has('locale-499')).toBe(false);
    expect(cache.get('locale-500')).toBe(500);
  });

  it('keeps at least one entry whatever maxEntries is', () => {
    const cache = new TTLCache<string>(60_000, 0);
    cache.set('a', '1');

    expect(cache.get('a')).toBe('1');
  });
});

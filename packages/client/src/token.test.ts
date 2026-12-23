import { describe, expect, it } from 'vitest';

import { localessTokenProblem, localessTokenType } from './token.js';

const PUBLIC = 'pub_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZab';
const PREVIEW = 'prv_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZab';
const MANAGEMENT = 'mgt_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZab';

describe('localessTokenType', () => {
  it('reads the type from the prefix', () => {
    expect(localessTokenType(PUBLIC)).toBe('public');
    expect(localessTokenType(PREVIEW)).toBe('preview');
    expect(localessTokenType(MANAGEMENT)).toBe('management');
  });

  it('knows no type for a value without a Localess 5 prefix', () => {
    for (const token of ['flXVeAzOYCarsy3pYZt8', 'PUB_abc', 'pub', 'pub-abc', ' pub_abc', '', undefined as unknown as string]) {
      expect(localessTokenType(token), JSON.stringify(token)).toBeUndefined();
    }
  });
});

describe('localessTokenProblem', () => {
  it('has none for a Public or a Preview token', () => {
    expect(localessTokenProblem(PUBLIC)).toBeUndefined();
    expect(localessTokenProblem(PREVIEW)).toBeUndefined();
  });

  it('refuses a Management token', () => {
    expect(localessTokenProblem(MANAGEMENT)).toMatch(/Management token \(`mgt_…`\).*@localess\/cli/);
  });

  it('refuses a value without a prefix, naming the prefixes', () => {
    expect(localessTokenProblem('flXVeAzOYCarsy3pYZt8')).toMatch(/not a Localess API token.*`pub_`.*`prv_`.*before Localess 5\.0\.0/);
  });

  it('refuses drafts with a Public token only', () => {
    expect(localessTokenProblem(PUBLIC, { version: 'draft' })).toMatch(/`version: 'draft'` needs a Preview token/);
    expect(localessTokenProblem(PREVIEW, { version: 'draft' })).toBeUndefined();
    expect(localessTokenProblem(PUBLIC, {})).toBeUndefined();
  });
});

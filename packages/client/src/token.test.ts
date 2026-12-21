import { describe, expect, it } from 'vitest';

import { localessTokenProblem, localessTokenType, localessTokenWarning } from './token.js';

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
  it('allows a Public token anywhere, and a Preview token on a server, for published content and drafts', () => {
    expect(localessTokenProblem(PUBLIC, { runtime: 'server' })).toBeUndefined();
    expect(localessTokenProblem(PUBLIC, { runtime: 'browser' })).toBeUndefined();
    expect(localessTokenProblem(PREVIEW, { runtime: 'server' })).toBeUndefined();
    expect(localessTokenProblem(PREVIEW, { runtime: 'server', version: 'draft' })).toBeUndefined();
  });

  it('refuses a Preview token in the browser, drafts or not', () => {
    for (const version of [undefined, 'draft'] as const) {
      expect(localessTokenProblem(PREVIEW, { runtime: 'browser', version })).toMatch(
        /Preview token \(`prv_…`\) reads drafts.*Public token.*`dangerouslyAllowPreviewTokenInBrowser: true`/
      );
    }
  });

  it('allows a Preview token in the browser only with dangerouslyAllowPreviewTokenInBrowser, and nothing else it would refuse', () => {
    const allow = { runtime: 'browser', dangerouslyAllowPreviewTokenInBrowser: true } as const;
    expect(localessTokenProblem(PREVIEW, allow)).toBeUndefined();
    expect(localessTokenProblem(PREVIEW, { ...allow, version: 'draft' })).toBeUndefined();
    expect(localessTokenProblem(MANAGEMENT, allow)).toMatch(/Management token/);
    expect(localessTokenProblem('flXVeAzOYCarsy3pYZt8', allow)).toMatch(/not a Localess API token/);
    expect(localessTokenProblem(PUBLIC, { ...allow, version: 'draft' })).toMatch(/needs a Preview token/);
  });

  it('refuses a Management token everywhere', () => {
    for (const runtime of ['server', 'browser'] as const) {
      expect(localessTokenProblem(MANAGEMENT, { runtime })).toMatch(/Management token \(`mgt_…`\).*@localess\/cli/);
    }
  });

  it('refuses a value without a prefix everywhere, naming the prefixes', () => {
    for (const runtime of ['server', 'browser'] as const) {
      expect(localessTokenProblem('flXVeAzOYCarsy3pYZt8', { runtime })).toMatch(
        /not a Localess API token.*`pub_`.*`prv_`.*before Localess 5\.0\.0/
      );
    }
  });

  it('refuses drafts with a Public token', () => {
    expect(localessTokenProblem(PUBLIC, { runtime: 'server', version: 'draft' })).toMatch(/needs a Preview token/);
  });
});

describe('localessTokenWarning', () => {
  it('warns for a Preview token that dangerouslyAllowPreviewTokenInBrowser lets run in the browser', () => {
    expect(localessTokenWarning(PREVIEW, { runtime: 'browser', dangerouslyAllowPreviewTokenInBrowser: true })).toMatch(
      /Preview token \(`prv_…`\) is in browser code.*every draft.*not designed for this.*never on a public site/
    );
  });

  it('says nothing without the setting, on a server, or for any other token', () => {
    expect(localessTokenWarning(PREVIEW, { runtime: 'browser' })).toBeUndefined();
    expect(localessTokenWarning(PREVIEW, { runtime: 'server', dangerouslyAllowPreviewTokenInBrowser: true })).toBeUndefined();
    for (const token of [PUBLIC, MANAGEMENT, 'flXVeAzOYCarsy3pYZt8']) {
      expect(localessTokenWarning(token, { runtime: 'browser', dangerouslyAllowPreviewTokenInBrowser: true })).toBeUndefined();
    }
  });
});

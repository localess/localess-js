import { describe, expect, it } from 'vitest';

import { LocalessDocument as CoreLocalessDocument } from '../core/components/localess-document.js';
import * as root from '../index.js';
import * as ssr from '../ssr/index.js';
import * as rsc from './index.js';
import { LocalessDocument as RscLocalessDocument } from './index.js';
import { LocalessDocument as RscOwnLocalessDocument } from './localess-document.js';

describe('@localess/react/rsc index', () => {
  it('exports its own Server-Action-driven LocalessDocument as the primary export', () => {
    expect(RscLocalessDocument).toBe(RscOwnLocalessDocument);
  });

  it('the primary LocalessDocument is a different implementation than the client-side core one', () => {
    expect(RscLocalessDocument).not.toBe(CoreLocalessDocument);
  });

  it('every entry point exports defineLocaless and localessClient, and no hook that fetches', () => {
    for (const entry of [root, ssr, rsc]) {
      expect(entry.defineLocaless).toBeTypeOf('function');
      expect(entry.localessClient).toBeTypeOf('function');
      expect(Object.keys(entry)).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(use|getLocalessClient)/)]));
    }
  });

  it('every entry point exports the two errors a fetch can throw, as classes', () => {
    for (const entry of [root, ssr, rsc]) {
      expect(entry.LocalessApiError).toBeTypeOf('function');
      expect(entry.LocalessNetworkError).toBeTypeOf('function');
    }
  });
});

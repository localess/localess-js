import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { resetClientForTest } from '../client.js';
import type { LocalessAssets } from '../models/index.js';
import { Localess } from '../plugin/localess-plugin.js';
import { useLocalessAssets } from './use-localess-assets.js';

const base = 'https://example.com/api/cdn/v1/spaces/space-1/assets';

function capture(options: Record<string, unknown>): LocalessAssets | undefined {
  let assets: LocalessAssets | undefined;
  const Comp = defineComponent({
    setup() {
      assets = useLocalessAssets();
      return () => h('div');
    },
  });
  mount(Comp, { global: { plugins: [[Localess, options]] } });
  return assets;
}

describe('useLocalessAssets', () => {
  afterEach(() => resetClientForTest());

  it('builds asset URLs when the plugin has no token', () => {
    const assets = capture({ origin: 'https://example.com/', spaceId: 'space-1' });
    expect(assets?.assetLink({ kind: 'asset', uri: 'img.png' }, { w: 800 })).toBe(`${base}/img.png?w=800`);
    expect(assets?.assetOriginalLink('img.png')).toBe(`${base}/img.png/original`);
    expect(assets?.assetDownloadLink('img.png')).toBe(`${base}/img.png/download`);
  });

  it('builds asset URLs when the plugin has a token too', () => {
    const assets = capture({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
    expect(assets?.assetLink('img.png', { f: 'webp' })).toBe(`${base}/img.png?f=webp`);
  });

  it('throws when used outside a Localess-installed app', () => {
    const Comp = defineComponent({
      setup() {
        useLocalessAssets();
        return () => h('div');
      },
    });
    expect(() => mount(Comp)).toThrow('[Localess] useLocalessAssets()');
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { createApp, defineComponent, h, inject } from 'vue';

import { getLocalessClient, resetClientForTest } from '../client.js';
import LocalessComponent from '../components/localess-component.vue';
import { useLocaless } from '../composables/use-localess.js';
import { Localess } from './localess-plugin.js';
import { LOCALESS_INJECTION_KEY } from './localess-symbol.js';

describe('Localess plugin', () => {
  afterEach(() => resetClientForTest());

  it('provides the client via app.use and registers it in core state', () => {
    let injected: unknown;
    const Root = defineComponent({
      setup() {
        injected = inject(LOCALESS_INJECTION_KEY);
        return () => h('div');
      },
    });

    const app = createApp(Root);
    app.use(Localess, { origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
    const el = document.createElement('div');
    app.mount(el);

    expect(injected).toBeDefined();
    expect(injected).toBe(getLocalessClient());
  });

  it('without a token registers the components and provides no client', () => {
    const Hero = defineComponent({ props: ['data'], render: () => h('section', { class: 'hero' }, 'hero') });
    let error: unknown;
    const Root = defineComponent({
      setup() {
        try {
          useLocaless();
        } catch (e) {
          error = e;
        }
        return () => h(LocalessComponent, { data: { _id: 'a', _schema: 'Hero' } });
      },
    });

    const app = createApp(Root);
    app.use(Localess, { origin: 'https://example.com', spaceId: 'space-1', components: { Hero } });
    const el = document.createElement('div');
    app.mount(el);

    expect(el.querySelector('.hero')).not.toBeNull();
    expect(String(error)).toMatch(/installed without a `token`/);
  });
});

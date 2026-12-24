import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import * as client from '../client.js';
import { setComponentsForTest } from '../client.js';
import LocalessDocument from './localess-document.vue';

const TitleProbe = defineComponent({
  props: ['data'],
  render() {
    return h('h1', this.data.title);
  },
});

const LocaleProbe = defineComponent({
  props: ['data', 'locale'],
  render() {
    return h('h1', `${this.data.title} (${this.locale})`);
  },
});

const MapsProbe = defineComponent({
  props: ['data', 'links', 'references', 'assets'],
  render() {
    return h('h1', [this.data.title, this.links?.x?.slug, this.references?.x?.slug, this.assets?.x?.name].join(' | '));
  },
});

const maps = (name: string) => ({
  links: { x: { slug: `${name}-link` } },
  references: { x: { slug: `${name}-reference` } },
  assets: { x: { name: `${name}-asset` } },
});

describe('LocalessDocument', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the registered component using document.data', () => {
    setComponentsForTest({ page: TitleProbe });

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any },
    });

    expect(wrapper.text()).toContain('Hello');
  });

  it('passes document.locale to the component', () => {
    setComponentsForTest({ page: LocaleProbe });

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', locale: 'de', data: { _schema: 'page', title: 'Hello' } } as any },
    });

    expect(wrapper.text()).toBe('Hello (de)');
  });

  it('re-renders with the new content when the document prop changes (e.g. client-side navigation to a new slug)', async () => {
    setComponentsForTest({ page: TitleProbe });

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Home' } } as any },
    });
    expect(wrapper.text()).toContain('Home');

    await wrapper.setProps({ document: { id: 'c2', _schema: 'page', data: { _schema: 'page', title: 'About' } } as any });

    expect(wrapper.text()).toContain('About');
  });

  it('re-renders with the edits of its own document', async () => {
    setComponentsForTest({ page: TitleProbe });
    const spy = vi.spyOn(client, 'localessSyncOnDocument');

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any },
    });
    expect(wrapper.text()).toContain('Hello');

    // Subscribed to its own document only; filtering by id is covered by the sync controller's tests.
    const [documentId, callback] = spy.mock.calls[0];
    expect(documentId).toBe('c1');
    const data = { _schema: 'page', title: 'Updated' };
    callback(data as any, { type: 'input', documentId: 'c1', data });
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Updated');
  });

  it('renders the links, references and assets sent with an edit, and keeps them for an edit without them', async () => {
    setComponentsForTest({ page: MapsProbe });
    const spy = vi.spyOn(client, 'localessSyncOnDocument');
    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', data: { _schema: 'page', title: 'Hello' }, ...maps('old') } as any },
    });
    expect(wrapper.text()).toBe('Hello | old-link | old-reference | old-asset');
    const send = async (title: string, rest: object = {}) => {
      const data = { _schema: 'page', title };
      spy.mock.calls[0][1](data as any, { type: 'input', documentId: 'c1', data, ...rest });
      await wrapper.vm.$nextTick();
    };

    await send('First', maps('new'));
    expect(wrapper.text()).toBe('First | new-link | new-reference | new-asset');

    await send('Second');
    expect(wrapper.text()).toBe('Second | new-link | new-reference | new-asset');

    await wrapper.setProps({ document: { id: 'c2', data: { _schema: 'page', title: 'Other' }, ...maps('other') } as any });
    expect(wrapper.text()).toBe('Other | other-link | other-reference | other-asset');
  });

  it('subscribes again when the document prop changes', async () => {
    setComponentsForTest({ page: TitleProbe });
    const unsubscribe = vi.fn();
    const spy = vi.spyOn(client, 'localessSyncOnDocument').mockReturnValue(unsubscribe);

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Home' } } as any },
    });
    await wrapper.setProps({ document: { id: 'c2', _schema: 'page', data: { _schema: 'page', title: 'About' } } as any });

    expect(spy.mock.calls.map(([id]) => id)).toEqual(['c1', 'c2']);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('removes its sync subscription on unmount', () => {
    setComponentsForTest({ page: TitleProbe });
    const unsubscribe = vi.fn();
    vi.spyOn(client, 'localessSyncOnDocument').mockReturnValue(unsubscribe);

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any },
    });
    wrapper.unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('renders an inline error when document.data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const wrapper = mount(LocalessDocument, {
      props: { document: { id: 'c1', _schema: 'page' } as any },
    });

    expect(wrapper.text()).toContain('document.data');
  });
});

import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { defineLocaless, setComponentsForTest } from '../client.js';
import LocalessComponent from './localess-component.vue';

const Hero = defineComponent({
  props: ['data'],
  render() {
    return h('div', { class: 'hero' }, this.data._schema);
  },
});

const PropsProbe = defineComponent({
  props: ['data', 'assets', 'links', 'references'],
  render() {
    return h('div', { class: 'probe' }, [
      h('span', { class: 'assets-keys' }, Object.keys(this.assets ?? {}).join(',')),
      h('span', { class: 'links-keys' }, Object.keys(this.links ?? {}).join(',')),
      h('span', { class: 'references-keys' }, Object.keys(this.references ?? {}).join(',')),
    ]);
  },
});

const LocaleProbe = defineComponent({
  props: ['data', 'locale'],
  render() {
    return h('h1', `${this.data.title} (${this.locale})`);
  },
});

describe('LocalessComponent', () => {
  it('renders the registered component for a schema and applies editable attrs', () => {
    setComponentsForTest({ hero: Hero });
    const wrapper = mount(LocalessComponent, {
      props: { data: { _id: 'abc', _schema: 'hero' } },
    });
    expect(wrapper.find('.hero').exists()).toBe(true);
    expect(wrapper.find('.hero').attributes('data-ll-id')).toBe('abc');
    expect(wrapper.find('.hero').attributes('data-ll-schema')).toBe('hero');
  });

  it('passes the locale to the registered component', () => {
    setComponentsForTest({ page: LocaleProbe });
    const wrapper = mount(LocalessComponent, { props: { data: { _id: 'abc', _schema: 'page', title: 'Hello' }, locale: 'de' } });
    expect(wrapper.text()).toBe('Hello (de)');
  });

  it('forwards assets, links, and references to the registered component', () => {
    setComponentsForTest({ probe: PropsProbe });
    const wrapper = mount(LocalessComponent, {
      props: {
        data: { _id: 'abc', _schema: 'probe' },
        assets: { a1: { uri: 'x' } as any },
        links: { l1: { name: 'Home' } as any },
        references: { r1: { _id: 'r1', _schema: 'page', data: { _schema: 'page' } } as any },
      },
    });
    expect(wrapper.find('.assets-keys').text()).toBe('a1');
    expect(wrapper.find('.links-keys').text()).toBe('l1');
    expect(wrapper.find('.references-keys').text()).toBe('r1');
  });

  it('renders the fallback with the props and the editable attributes of a registered component', () => {
    const options = { origin: 'https://cms.example.com', spaceId: 'space-1' };
    defineLocaless({ ...options, fallbackComponent: LocaleProbe });
    const wrapper = mount(LocalessComponent, { props: { data: { _id: 'abc', _schema: 'teaser-card', title: 'Hello' }, locale: 'de' } });
    expect(wrapper.html()).toBe('<h1 data-ll-id="abc" data-ll-schema="teaser-card">Hello (de)</h1>');
    defineLocaless(options);
  });

  it('renders nothing, without a warning, for an unregistered schema when the fallback is false', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const options = { origin: 'https://cms.example.com', spaceId: 'space-1' };
    defineLocaless({ ...options, components: { probe: PropsProbe }, fallbackComponent: false });
    const missing = mount(LocalessComponent, { props: { data: { _id: 'a', _schema: 'teaser-card' } } });
    const registered = mount(LocalessComponent, { props: { data: { _id: 'b', _schema: 'probe' } } });
    expect(missing.html()).toBe('<!--v-if-->');
    expect(registered.find('.assets-keys').exists()).toBe(true);
    expect(warnSpy).not.toHaveBeenCalled();
    defineLocaless(options);
    warnSpy.mockRestore();
  });

  it('names the missing component in an element editors can select, and warns once per schema, when the schema is unregistered and there is no fallback', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setComponentsForTest({});
    const props = { data: { _id: 'abc', _schema: 'teaser-card' } };
    const wrapper = mount(LocalessComponent, { props });
    mount(LocalessComponent, { props });
    expect(wrapper.find('p').html()).toBe(
      '<p data-ll-id="abc" data-ll-schema="teaser-card">No component for schema <b>teaser-card</b>. Add a <b>TeaserCard</b> component to <code>componentsDir</code>, or register one for <b>teaser-card</b> in <code>components</code>.</p>'
    );
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[Localess] No component for schema "teaser-card". Add a TeaserCard component to componentsDir, or register one for "teaser-card" in components.'
    );
    warnSpy.mockRestore();
  });
});

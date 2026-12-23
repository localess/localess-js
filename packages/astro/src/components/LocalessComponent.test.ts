import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PropsProbe from '../__fixtures__/PropsProbe.astro';
import LocalessComponent from './LocalessComponent.astro';

const registry = vi.hoisted(() => ({
  localessComponents: {} as Record<string, () => Promise<unknown>>,
  localessFallbackComponent: undefined as (() => Promise<unknown>) | false | undefined,
}));

vi.mock('virtual:import-localess-components', () => registry);

const props = {
  data: { _id: '1', _schema: 'NewBlock', title: 'Title' },
  links: { l1: { id: 'l1' } },
  references: { r1: { id: 'r1' } },
  assets: { a1: { name: 'image' } },
  locale: 'de',
};

/** What {@link PropsProbe} was given. */
function probed(html: string) {
  return JSON.parse(html.slice(html.indexOf('{'), html.lastIndexOf('}') + 1));
}

describe('LocalessComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    registry.localessComponents = {};
    registry.localessFallbackComponent = undefined;
  });

  it('renders the component registered for the schema', async () => {
    registry.localessComponents = { NewBlock: async () => PropsProbe };
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props });

    expect(probed(html)).toEqual({ ...props, 'data-ll-id': '1', 'data-ll-schema': 'NewBlock' });
  });

  it('renders a message editors can select instead of failing the page when no component and no fallback match the schema', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'NewBlock' } } });

    expect(html).toContain(
      '<p data-ll-id="1" data-ll-schema="NewBlock">No component for schema <b>NewBlock</b>. Add a <b>NewBlock</b> component to <code>componentsDir</code>, or register one for <b>NewBlock</b> in <code>components</code>.</p>'
    );
    expect(warn).toHaveBeenCalledWith(
      '[Localess] No component for schema "NewBlock". Add a NewBlock component to componentsDir, or register one for "NewBlock" in components.'
    );
  });

  it('warns once per schema', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const container = await AstroContainer.create();
    const props = { data: { _id: '1', _schema: 'teaser-card' } };

    const html = await container.renderToString(LocalessComponent, { props });
    await container.renderToString(LocalessComponent, { props });

    expect(html).toContain('Add a <b>TeaserCard</b> component');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('renders the fallback component for a schema with no component, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    registry.localessFallbackComponent = async () => PropsProbe;
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props });

    expect(probed(html)).toEqual({ ...props, 'data-ll-id': '1', 'data-ll-schema': 'NewBlock' });
    expect(html).not.toContain('No component for schema');
    expect(warn).not.toHaveBeenCalled();
  });

  it('renders nothing, without a warning, for a schema with no component when the fallback is false', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    registry.localessComponents = { Registered: async () => PropsProbe };
    registry.localessFallbackComponent = false;
    const container = await AstroContainer.create();

    expect((await container.renderToString(LocalessComponent, { props })).trim()).toBe('');
    const registered = { ...props, data: { ...props.data, _schema: 'Registered' } };
    expect(probed(await container.renderToString(LocalessComponent, { props: registered })).data).toEqual(registered.data);
    expect(warn).not.toHaveBeenCalled();
  });

  it('prefers the component registered for the schema to the fallback component', async () => {
    registry.localessComponents = { NewBlock: async () => PropsProbe };
    registry.localessFallbackComponent = async () => {
      throw new Error('The fallback was loaded');
    };
    const container = await AstroContainer.create();

    expect(probed(await container.renderToString(LocalessComponent, { props })).data).toEqual(props.data);
  });
});

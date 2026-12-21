import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';

import FallbackComponent from './FallbackComponent.astro';
import LocalessComponent from './LocalessComponent.astro';

const registry = vi.hoisted(() => ({
  localessComponents: {} as Record<string, () => Promise<unknown>>,
  localessFallbackComponent: undefined as (() => Promise<unknown>) | undefined,
}));

vi.mock('virtual:import-localess-components', () => registry);

describe('LocalessComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    registry.localessComponents = {};
    registry.localessFallbackComponent = undefined;
  });

  it('renders the component registered for the schema', async () => {
    registry.localessComponents = { Hero: async () => FallbackComponent };
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'Hero' } } });

    expect(html).toContain('No component for schema <b');
  });

  it('renders a message instead of failing the page when no component and no fallback match the schema', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'NewBlock' } } });

    expect(html).toContain(
      '<p>No component for schema <b>NewBlock</b>. Add a <b>NewBlock</b> component to <code>componentsDir</code>, or register one for <b>NewBlock</b> in <code>components</code>.</p>'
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
    registry.localessFallbackComponent = async () => FallbackComponent;
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'NewBlock' } } });

    expect(html).toContain('No component for schema <b');
    expect(warn).not.toHaveBeenCalled();
  });
});

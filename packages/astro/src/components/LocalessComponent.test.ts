import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, describe, expect, it, vi } from 'vitest';

import FallbackComponent from './FallbackComponent.astro';
import LocalessComponent from './LocalessComponent.astro';

const registry = vi.hoisted(() => ({ localessComponents: {} as Record<string, () => Promise<unknown>> }));

vi.mock('virtual:localess-options', () => ({ default: { componentsDir: 'src/components/localess' } }));
vi.mock('virtual:import-localess-components', () => registry);

describe('LocalessComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    registry.localessComponents = {};
  });

  it('renders the component registered for the schema', async () => {
    registry.localessComponents = { Hero: async () => FallbackComponent };
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'Hero' } } });

    expect(html).toContain('Component could not be found for schema');
  });

  it('renders a message instead of failing the page when no component and no fallback match the schema', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const container = await AstroContainer.create();

    const html = await container.renderToString(LocalessComponent, { props: { data: { _id: '1', _schema: 'NewBlock' } } });

    expect(html).toContain('could not find component with key <b>NewBlock</b>');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('No component found for schema "NewBlock"'));
  });
});

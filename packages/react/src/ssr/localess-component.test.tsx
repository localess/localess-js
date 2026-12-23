import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { defineLocaless } from '../core/client.js';
import { LocalessServerComponent } from './localess-component.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

function Hero({ data, ...rest }: any) {
  return <h1 {...rest}>{data.title}</h1>;
}

describe('LocalessServerComponent', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the registered component for a matching schema key', () => {
    defineLocaless({ ...baseOptions, components: { hero: Hero } });

    render(<LocalessServerComponent data={{ _schema: 'hero', title: 'Welcome' } as any} />);

    expect(screen.getByText('Welcome')).toBeDefined();
  });

  it('does not inject data-ll-* editable attributes (server-safe, no live editing)', () => {
    defineLocaless({ ...baseOptions, components: { hero: Hero } });

    const { container } = render(<LocalessServerComponent data={{ _schema: 'hero', _id: 'block-1', title: 'Welcome' } as any} />);

    expect(container.querySelector('[data-ll-id]')).toBeNull();
    expect(container.querySelector('[data-ll-schema]')).toBeNull();
  });

  it('renders the fallback component when no registry match is found', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Fallback({ data }: any) {
      return <div>Unknown: {data._schema}</div>;
    }
    defineLocaless({ ...baseOptions, fallbackComponent: Fallback });

    render(<LocalessServerComponent data={{ _schema: 'missing-schema' } as any} />);

    expect(screen.getByText('Unknown: missing-schema')).toBeDefined();
  });

  it('renders nothing, without a warning, for an unregistered schema when the fallback is false', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineLocaless({ ...baseOptions, fallbackComponent: false });

    const { container } = render(<LocalessServerComponent data={{ _id: 'a', _schema: 'missing-schema' } as any} />);

    expect(container.innerHTML).toBe('');
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('names the missing component when neither a match nor a fallback is registered', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineLocaless(baseOptions);

    const { container } = render(<LocalessServerComponent data={{ _id: 'a', _schema: 'hero-banner' } as any} />);

    expect(screen.getByText(/No component for schema/)).toBeDefined();
    expect(screen.getByText('HeroBanner')).toBeDefined();
    expect(container.querySelector('[data-ll-id]')).toBeNull();
  });

  it('renders an inline error when data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    defineLocaless(baseOptions);

    render(<LocalessServerComponent data={undefined as any} />);

    expect(screen.getByText(/property/i)).toBeDefined();
  });
});

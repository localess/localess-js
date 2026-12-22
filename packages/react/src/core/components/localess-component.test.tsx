import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { localessInit } from '../client.js';
import { LocalessComponent } from './localess-component.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

function Hero({ data, ...rest }: any) {
  return <h1 {...rest}>{data.title}</h1>;
}

function DatedPage({ data, locale }: any) {
  return <p>{`${data.title} (${locale})`}</p>;
}

describe('LocalessComponent', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the registered component for a matching schema key', () => {
    localessInit({ ...baseOptions, components: { hero: Hero } });

    render(<LocalessComponent data={{ _schema: 'hero', title: 'Welcome' } as any} />);

    expect(screen.getByText('Welcome')).toBeDefined();
  });

  it('passes the locale to the registered component', () => {
    localessInit({ ...baseOptions, components: { page: DatedPage } });

    render(<LocalessComponent data={{ _schema: 'page', title: 'Welcome' } as any} locale="de" />);

    expect(screen.getByText('Welcome (de)')).toBeDefined();
  });

  it('spreads localessEditable data-ll-* attributes onto the rendered component', () => {
    localessInit({ ...baseOptions, components: { hero: Hero } });

    const { container } = render(<LocalessComponent data={{ _schema: 'hero', _id: 'block-1', title: 'Welcome' } as any} />);

    expect(container.querySelector('[data-ll-id="block-1"]')).not.toBeNull();
    expect(container.querySelector('[data-ll-schema="hero"]')).not.toBeNull();
  });

  it('renders the fallback component, without a warning, when no registry match is found', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Fallback({ data }: any) {
      return <div>Unknown: {data._schema}</div>;
    }
    localessInit({ ...baseOptions, fallbackComponent: Fallback });

    render(<LocalessComponent data={{ _schema: 'missing-schema' } as any} />);

    expect(screen.getByText('Unknown: missing-schema')).toBeDefined();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('renders nothing, without a warning, for an unregistered schema when the fallback is false', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localessInit({ ...baseOptions, components: { hero: () => <h1>Hero</h1> }, fallbackComponent: false });

    const { container } = render(
      <>
        <LocalessComponent data={{ _id: 'a', _schema: 'missing-schema' } as any} />
        <LocalessComponent data={{ _id: 'b', _schema: 'hero' } as any} />
      </>
    );

    expect(container.innerHTML).toBe('<h1>Hero</h1>');
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('names the missing component, and warns once per schema, when neither a match nor a fallback is registered', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localessInit(baseOptions);

    const { container } = render(
      <>
        <LocalessComponent data={{ _id: 'a', _schema: 'teaser-card' } as any} />
        <LocalessComponent data={{ _id: 'b', _schema: 'teaser-card' } as any} />
      </>
    );

    expect(container.querySelector('p')?.innerHTML).toBe(
      'No component for schema <b>teaser-card</b>. Add a <b>TeaserCard</b> component to <code>componentsDir</code>, or register one for <b>teaser-card</b> in <code>components</code>.'
    );
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[Localess] No component for schema "teaser-card". Add a TeaserCard component to componentsDir, or register one for "teaser-card" in components.'
    );
  });

  it('renders an inline error when data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localessInit(baseOptions);

    render(<LocalessComponent data={undefined as any} />);

    expect(screen.getByText(/property/i)).toBeDefined();
  });
});

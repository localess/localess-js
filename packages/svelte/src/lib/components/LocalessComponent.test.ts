import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

import Hero from '../__fixtures__/hero.svelte';
import LocaleProbe from '../__fixtures__/locale-probe.svelte';
import PropsProbe from '../__fixtures__/props-probe.svelte';
import { defineLocaless } from '../client.js';
import LocalessComponent from './LocalessComponent.svelte';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

describe('LocalessComponent', () => {
  it('renders the registered component and applies editable attrs', () => {
    defineLocaless({ ...baseOptions, components: { hero: Hero as any } });
    render(LocalessComponent, { data: { _id: 'abc', _schema: 'hero' } });
    const el = screen.getByTestId('hero');
    expect(el).toHaveAttribute('data-ll-id', 'abc');
    expect(el).toHaveAttribute('data-ll-schema', 'hero');
  });

  it('names the missing component, and warns once per schema, when unregistered and no fallback', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineLocaless(baseOptions);
    const { container } = render(LocalessComponent, { data: { _id: 'abc', _schema: 'teaser-card' } });
    render(LocalessComponent, { data: { _id: 'def', _schema: 'teaser-card' } });
    expect(container.querySelector('p')?.innerHTML).toBe(
      'No component for schema <b>teaser-card</b>. Add a <b>TeaserCard</b> component to <code>componentsDir</code>, or register one for <b>teaser-card</b> in <code>components</code>.'
    );
    const message = container.querySelector('p');
    expect(message).toHaveAttribute('data-ll-id', 'abc');
    expect(message).toHaveAttribute('data-ll-schema', 'teaser-card');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[Localess] No component for schema "teaser-card". Add a TeaserCard component to componentsDir, or register one for "teaser-card" in components.'
    );
    warnSpy.mockRestore();
  });

  it('renders nothing, without a warning, for an unregistered schema when the fallback is false', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineLocaless({ ...baseOptions, components: { hero: Hero as any }, fallbackComponent: false });
    const { container } = render(LocalessComponent, { data: { _id: 'abc', _schema: 'teaser-card' } });
    expect(container.querySelector('*:not(div)')).toBeNull();
    expect(container.textContent).toBe('');
    render(LocalessComponent, { data: { _id: 'def', _schema: 'hero' } });
    expect(screen.getByTestId('hero')).toBeInTheDocument();
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('passes the locale to the registered component', () => {
    defineLocaless({ ...baseOptions, components: { page: LocaleProbe as any } });
    const page = { _id: 'abc', _schema: 'page', title: 'Hello' };
    render(LocalessComponent, { data: page, locale: 'de' });
    expect(screen.getByText('Hello (de)')).toBeInTheDocument();
  });

  it('forwards assets, links, and references to the registered component', () => {
    defineLocaless({ ...baseOptions, components: { probe: PropsProbe as any } });
    render(LocalessComponent, {
      data: { _id: 'abc', _schema: 'probe' },
      assets: { a1: { uri: 'x' } as any },
      links: { l1: { name: 'Home' } as any },
      references: { r1: { _id: 'r1', _schema: 'page', data: { _schema: 'page' } } as any },
    });
    expect(screen.getByTestId('assets-keys')).toHaveTextContent('a1');
    expect(screen.getByTestId('links-keys')).toHaveTextContent('l1');
    expect(screen.getByTestId('references-keys')).toHaveTextContent('r1');
  });

  it('defaults assets, links, and references to empty objects when omitted', () => {
    defineLocaless({ ...baseOptions, components: { probe: PropsProbe as any } });
    render(LocalessComponent, { data: { _id: 'abc', _schema: 'probe' } });
    expect(screen.getByTestId('assets-keys')).toHaveTextContent('');
    expect(screen.getByTestId('links-keys')).toHaveTextContent('');
    expect(screen.getByTestId('references-keys')).toHaveTextContent('');
  });

  it('gives the fallback component the editable attrs, as a registered one', () => {
    defineLocaless({ ...baseOptions, fallbackComponent: Hero as any });
    render(LocalessComponent, { data: { _id: 'abc', _schema: 'missing' } });
    const el = screen.getByTestId('hero');
    expect(el).toHaveAttribute('data-ll-id', 'abc');
    expect(el).toHaveAttribute('data-ll-schema', 'missing');
  });

  it('forwards assets, links, and references to the fallback component', () => {
    defineLocaless({ ...baseOptions, fallbackComponent: PropsProbe as any });
    render(LocalessComponent, {
      data: { _id: 'abc', _schema: 'missing' },
      assets: { a1: { uri: 'x' } as any },
      links: { l1: { name: 'Home' } as any },
      references: { r1: { _id: 'r1', _schema: 'page', data: { _schema: 'page' } } as any },
    });
    expect(screen.getByTestId('assets-keys')).toHaveTextContent('a1');
    expect(screen.getByTestId('links-keys')).toHaveTextContent('l1');
    expect(screen.getByTestId('references-keys')).toHaveTextContent('r1');
  });
});

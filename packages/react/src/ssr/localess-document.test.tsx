import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { localessInit } from '../core/client.js';
import { LocalessServerDocument } from './localess-document.js';

const baseOptions = { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' };

function Page({ data }: any) {
  return <p>{data.title}</p>;
}

function DatedPage({ data, locale }: any) {
  return <p>{`${data.title} (${locale})`}</p>;
}

describe('LocalessServerDocument', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the registered component using document.data', () => {
    localessInit({ ...baseOptions, components: { page: Page } });

    render(<LocalessServerDocument document={{ _id: 'c1', _schema: 'page', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello')).toBeDefined();
  });

  it('passes document.locale to the component', () => {
    localessInit({ ...baseOptions, components: { page: DatedPage } });

    render(<LocalessServerDocument document={{ id: 'c1', locale: 'de', data: { _schema: 'page', title: 'Hello' } } as any} />);

    expect(screen.getByText('Hello (de)')).toBeDefined();
  });

  it('renders an inline error when document.data is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<LocalessServerDocument document={{ _id: 'c1', _schema: 'page' } as any} />);

    expect(screen.getByText(/document\.data/)).toBeDefined();
  });
});

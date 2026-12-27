import { describe, expect, it, vi } from 'vitest';

vi.mock('virtual:localess-options', () => ({ default: { componentsDir: 'src', spaceId: 'space-1' } }));

const { onRequest } = await import('./middleware.js');

function makeContext(overrides: Partial<{ method: string; headers: Record<string, string>; body: unknown }> = {}) {
  const { method = 'POST', headers = {}, body } = overrides;
  const request = new Request('https://example.com/', {
    method,
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { request, locals: {} as Record<string, unknown> };
}

describe('onRequest', () => {
  const next = vi.fn().mockResolvedValue(new Response('ok'));

  it('populates locals with the edits of each document when the request is a validated preview POST', async () => {
    const page = { data: { _id: '1', _schema: 'page' }, links: { l1: { id: 'l1' } }, references: {}, assets: {} };
    const header = { data: { _id: '2', _schema: 'header' } };
    const context = makeContext({ body: { edits: { 'doc-1': page, header }, spaceId: 'space-1' } });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toEqual({ 'doc-1': page, header });
  });

  it('ignores a POST without edits', async () => {
    const context = makeContext({ body: { documentId: 'doc-1', data: { _id: '1' }, spaceId: 'space-1' } });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toBeUndefined();
  });

  it('keeps only the edits whose data, links, references and assets are objects', async () => {
    const data = { _id: '1', _schema: 'page' };
    const page = { data };
    const refused = {
      list: [page],
      text: 'page',
      none: null,
      noData: { links: {} },
      listData: { data: [data] },
      links: { data, links: ['l1'] },
      references: { data, references: null },
      assets: { data, assets: 'a1' },
    };
    const context = makeContext({ body: { edits: { 'doc-1': page, ...refused }, spaceId: 'space-1' } });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toEqual({ 'doc-1': page });
  });

  it('ignores edits that are not an object of documents', async () => {
    const context = makeContext({ body: { edits: [{ _id: '1' }], spaceId: 'space-1' } });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toBeUndefined();
  });

  it('ignores GET requests', async () => {
    const context = makeContext({ method: 'GET' });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toBeUndefined();
  });

  it('ignores a POST missing Sec-Fetch-Site: same-origin', async () => {
    const context = makeContext({
      body: { edits: { 'doc-1': { data: { _id: '1' } } }, spaceId: 'space-1' },
      headers: { 'sec-fetch-site': 'cross-site' },
    });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toBeUndefined();
  });

  it('ignores a POST with a mismatched spaceId', async () => {
    const context = makeContext({ body: { edits: { 'doc-1': { data: { _id: '1' } } }, spaceId: 'wrong-space' } });

    await onRequest(context as any, next);

    expect(context.locals._localess_preview_edits).toBeUndefined();
  });

  it('calls next() and returns its response regardless of validation outcome', async () => {
    const context = makeContext({ method: 'GET' });

    const response = await onRequest(context as any, next);

    expect(response).toBeInstanceOf(Response);
    expect(next).toHaveBeenCalled();
  });
});

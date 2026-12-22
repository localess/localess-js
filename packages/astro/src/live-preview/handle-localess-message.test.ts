// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let handleLocalessMessage: typeof import('./handle-localess-message.js').handleLocalessMessage;

describe('handleLocalessMessage', () => {
  beforeEach(async () => {
    vi.resetModules();
    ({ handleLocalessMessage } = await import('./handle-localess-message.js'));
    vi.useFakeTimers();
    document.body.innerHTML = '<div data-ll-id="1" data-ll-schema="page">Old</div>';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as any).__localessSpaceId;
  });

  it('reloads immediately on save/publish/unpublish, without debouncing', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload, href: 'https://example.com/' });

    await handleLocalessMessage({ type: 'publish', documentId: 'doc-1' } as any);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing synchronous for pong/enterSchema/hoverSchema/leaveSchema', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await handleLocalessMessage({ type: 'pong' } as any);
    await handleLocalessMessage({ type: 'enterSchema', id: '1', schema: 'page' } as any);

    vi.runAllTimers();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('debounces input/change events before POSTing, sending data and spaceId', async () => {
    (window as any).__localessSpaceId = 'space-1';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('<div data-ll-id="1" data-ll-schema="page">New</div>', { status: 200 }));
    vi.stubGlobal('location', { ...window.location, href: 'https://example.com/' });

    const data = { _id: '1', _schema: 'page' };
    await handleLocalessMessage({ type: 'input', documentId: 'doc-1', data } as any);
    expect(fetchSpy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(500);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://example.com/',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ edits: { 'doc-1': { data } }, spaceId: 'space-1' }) })
    );
  });

  it('sends the latest edits of every document edited since the page loaded', async () => {
    (window as any).__localessSpaceId = 'space-1';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response('<div data-ll-id="1" data-ll-schema="page">New</div>', { status: 200 }));
    vi.stubGlobal('location', { ...window.location, href: 'https://example.com/' });

    const typed = { _id: '1', _schema: 'page', title: 'Typed' };
    const changed = { _id: '1', _schema: 'page', title: 'Changed' };
    const header = { _id: '2', _schema: 'header', title: 'Header' };
    await handleLocalessMessage({ type: 'input', documentId: 'doc-1', data: typed } as any);
    await handleLocalessMessage({ type: 'change', documentId: 'doc-1', data: changed } as any);
    await vi.advanceTimersByTimeAsync(500);
    await handleLocalessMessage({ type: 'input', documentId: 'header', data: header } as any);
    await vi.advanceTimersByTimeAsync(500);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchSpy.mock.calls[0][1]!.body as string)).toEqual({ edits: { 'doc-1': { data: changed } }, spaceId: 'space-1' });
    expect(JSON.parse(fetchSpy.mock.calls[1][1]!.body as string)).toEqual({
      edits: { 'doc-1': { data: changed }, header: { data: header } },
      spaceId: 'space-1',
    });
  });

  it('sends the links, references and assets of an edit, and those of the edit before when it has none', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('<p></p>', { status: 200 }));
    vi.stubGlobal('location', { ...window.location, href: 'https://example.com/' });
    const maps = { links: { l1: { id: 'l1' } }, references: { r1: { id: 'r1' } }, assets: { a1: { id: 'a1' } } };
    const empty = { links: {}, references: {}, assets: {} };

    await handleLocalessMessage({ type: 'input', documentId: 'doc-1', data: { title: 'First' }, ...maps } as any);
    await vi.advanceTimersByTimeAsync(500);
    await handleLocalessMessage({ type: 'input', documentId: 'doc-1', data: { title: 'Second' } } as any);
    await vi.advanceTimersByTimeAsync(500);
    await handleLocalessMessage({ type: 'input', documentId: 'doc-1', data: { title: 'Third' }, ...empty } as any);
    await vi.advanceTimersByTimeAsync(500);

    expect(fetchSpy.mock.calls.map(call => JSON.parse(call[1]!.body as string).edits)).toEqual([
      { 'doc-1': { data: { title: 'First' }, ...maps } },
      { 'doc-1': { data: { title: 'Second' }, ...maps } },
      { 'doc-1': { data: { title: 'Third' }, ...empty } },
    ]);
  });

  it('morphdom-patches the DOM with the response body, keyed by data-ll-id', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html><body><div data-ll-id="1" data-ll-schema="page">New</div></body></html>', { status: 200 })
    );
    vi.stubGlobal('location', { ...window.location, href: 'https://example.com/' });

    await handleLocalessMessage({ type: 'change', documentId: 'doc-1', data: { _id: '1', _schema: 'page' } } as any);
    await vi.advanceTimersByTimeAsync(500);
    await vi.waitFor(() => expect(document.body.textContent).toContain('New'));
  });

  /** Patches the page the way the Visual Editor does, and returns once the DOM has settled. */
  async function patch(): Promise<void> {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html><body><div data-ll-id="1" data-ll-schema="page">New</div></body></html>', { status: 200 })
    );
    vi.stubGlobal('location', { ...window.location, href: 'https://example.com/' });

    await handleLocalessMessage({ type: 'change', documentId: 'doc-1', data: { _id: '1', _schema: 'page' } } as any);
    await vi.advanceTimersByTimeAsync(500);
    await vi.waitFor(() => expect(document.body.textContent).toContain('New'));
  }

  it("keeps the sync script's snackbar container across a patch", async () => {
    // The server HTML knows nothing about the container, so morphdom used to discard it and
    // every later snackbar had nowhere to render.
    const container = document.createElement('div');
    container.className = 'll-snackbar-container';
    container.appendChild(document.createElement('div')).className = 'll-snackbar';
    document.body.appendChild(container);

    await patch();

    expect(document.querySelector('.ll-snackbar-container')).not.toBeNull();
    expect(document.querySelectorAll('.ll-snackbar')).toHaveLength(1);
  });

  it('keeps the editor hover highlight on a patched element', async () => {
    // morphdom copies `class` from the incoming element, which dropped the highlight the
    // editor applies on hoverSchema.
    document.querySelector('[data-ll-id="1"]')!.classList.add('ll-hover-highlight');

    await patch();

    expect(document.querySelector('[data-ll-id="1"]')!.classList.contains('ll-hover-highlight')).toBe(true);
  });
});

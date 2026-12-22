import { render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const localessLiveEditActionMock = vi.fn();
vi.mock('./live-edit-action.js', () => ({ localessLiveEditAction: localessLiveEditActionMock }));

import type { LiveEditListenerProps } from './live-edit-listener.js';

type LocalessEvent = { type: string; documentId?: string; data?: unknown; links?: unknown; references?: unknown; assets?: unknown };
type LocalessEventListener = (event: LocalessEvent) => void;

const SCRIPT_ID = 'localess-js-sync';
const ORIGIN = 'https://cms.example.com';

/**
 * Frames the page so the Visual Editor environment check passes. That check lives
 * in `@localess/live-preview` now, so faking it at the environment level is the
 * only thing that actually reaches it.
 */
function enterEditorFrame(): void {
  vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
}

/** A stand-in for the sync script's `window.localess`, with `on` and `onChange` as the real one has. */
function mockWindowLocaless() {
  const listeners: { types: string[]; cb: LocalessEventListener }[] = [];
  const add = (types: string | string[], cb: LocalessEventListener) => {
    const entry = { types: Array.isArray(types) ? types : [types], cb };
    listeners.push(entry);
    return () => {
      const index = listeners.indexOf(entry);
      if (index >= 0) listeners.splice(index, 1);
    };
  };
  (window as any).localess = {
    on: add,
    onChange: (cb: LocalessEventListener) => add(['input', 'change'], cb),
  };
  return {
    emit: (event: LocalessEvent) => [...listeners].filter(l => l.types.includes(event.type)).forEach(l => l.cb(event)),
    /** Subscriptions besides the controller's own tracking (its `onChange` and `pong`). */
    listenerCount: () => listeners.length - 2,
  };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 10));

/** Records the sync script tags the listener adds, without loading them: happy-dom has JavaScript loading off and reports each attempt. */
function captureScripts(): HTMLScriptElement[] {
  const scripts: HTMLScriptElement[] = [];
  vi.spyOn(document.head, 'appendChild').mockImplementation(node => {
    scripts.push(node as unknown as HTMLScriptElement);
    return node;
  });
  return scripts;
}

describe('LiveEditListener', () => {
  /** Imported fresh for each test: its sync controller is module state, shared by every listener on a page. */
  let LiveEditListener: ComponentType<LiveEditListenerProps>;

  beforeEach(async () => {
    vi.resetModules();
    ({ LiveEditListener } = await import('./live-edit-listener.js'));
  });

  afterEach(() => {
    delete (window as any).localess;
    localessLiveEditActionMock.mockReset();
    vi.restoreAllMocks();
    document.getElementById(SCRIPT_ID)?.remove();
  });

  it('renders nothing', () => {
    const { container } = render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    expect(container.innerHTML).toBe('');
  });

  it('loads the sync script from the origin, with debug and the SDK name', () => {
    enterEditorFrame();
    const appended = captureScripts();

    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} debug={true} />);

    expect(appended).toHaveLength(1);
    expect(appended[0].src).toBe(`${ORIGIN}/scripts/sync-v1.js`);
    expect(appended[0].getAttribute('data-debug')).toBe('true');
    expect(appended[0].getAttribute('data-sdk')).toMatch(/^@localess\/react@/);
  });

  it('loads the sync script once for every listener on the page', () => {
    enterEditorFrame();
    const appended = captureScripts();

    render(
      <>
        <LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />
        <LiveEditListener id="doc-2" origin={ORIGIN} enableSync={true} />
      </>
    );

    expect(appended).toHaveLength(1);
  });

  it('calls localessLiveEditAction with id, current pathname, event type, and data on a change event', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));

    bridge.emit({ type: 'change', documentId: 'doc-1', data: { title: 'Updated' } });

    await vi.waitFor(() =>
      expect(localessLiveEditActionMock).toHaveBeenCalledWith({
        id: 'doc-1',
        path: window.location.pathname,
        type: 'change',
        data: { title: 'Updated' },
      })
    );
  });

  it('sends the links, references and assets of an edit, and those of the edit before when it has none', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));
    const maps = { links: { l1: { id: 'l1' } }, references: { r1: { id: 'r1' } }, assets: { a1: { id: 'a1' } } };
    const call = { id: 'doc-1', path: window.location.pathname, type: 'input' };

    bridge.emit({ type: 'input', documentId: 'doc-1', data: { title: 'First' }, ...maps });
    bridge.emit({ type: 'input', documentId: 'doc-1', data: { title: 'Second' } });
    bridge.emit({ type: 'input', documentId: 'doc-1', data: { title: 'Third' }, links: {}, references: {}, assets: {} });

    await vi.waitFor(() => expect(localessLiveEditActionMock).toHaveBeenCalledTimes(3));
    expect(localessLiveEditActionMock.mock.calls.map(([input]) => input)).toEqual([
      { ...call, data: { title: 'First' }, ...maps },
      { ...call, data: { title: 'Second' }, ...maps },
      { ...call, data: { title: 'Third' }, links: {}, references: {}, assets: {} },
    ]);
  });

  it.each(['save', 'publish', 'unpublish'])('calls localessLiveEditAction without data on %s', async type => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));

    bridge.emit({ type, documentId: 'doc-1' });

    await vi.waitFor(() =>
      expect(localessLiveEditActionMock).toHaveBeenCalledWith({ id: 'doc-1', path: window.location.pathname, type, data: undefined })
    );
  });

  it('runs the action with the latest edit when it mounts after its document was edited, e.g. after client-side navigation', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    const page = render(<LiveEditListener id="home" origin={ORIGIN} enableSync={true} />);
    await settle();

    bridge.emit({ type: 'change', documentId: 'beta', data: { title: 'First' } });
    bridge.emit({ type: 'input', documentId: 'beta', data: { title: 'Latest' } });
    bridge.emit({ type: 'change', documentId: 'other', data: { title: 'Other' } });
    await settle();
    expect(localessLiveEditActionMock).not.toHaveBeenCalled();

    page.rerender(<LiveEditListener id="beta" origin={ORIGIN} enableSync={true} />);

    await vi.waitFor(() => expect(localessLiveEditActionMock).toHaveBeenCalledTimes(1));
    expect(localessLiveEditActionMock).toHaveBeenCalledWith({
      id: 'beta',
      path: window.location.pathname,
      type: 'input',
      data: { title: 'Latest' },
    });
  });

  it('logs a failed sync script load instead of leaving the rejection unhandled', async () => {
    enterEditorFrame();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const appended = captureScripts();

    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    appended[0].onerror?.(new Event('error'));

    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith('[Localess] Failed to load sync script.', expect.anything()));
  });

  it('ignores events for another document on the same page', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));

    bridge.emit({ type: 'change', documentId: 'header', data: { title: 'Header' } });
    bridge.emit({ type: 'save', documentId: 'header' });
    await settle();

    expect(localessLiveEditActionMock).not.toHaveBeenCalled();
  });

  it('stops calling the action after unmount, e.g. on client-side navigation', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    const { unmount } = render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));
    bridge.emit({ type: 'change', documentId: 'doc-1', data: { title: 'First' } });
    await vi.waitFor(() => expect(localessLiveEditActionMock).toHaveBeenCalledTimes(1));

    unmount();
    bridge.emit({ type: 'change', documentId: 'doc-1', data: { title: 'Second' } });
    bridge.emit({ type: 'save', documentId: 'doc-1' });
    await settle();

    expect(bridge.listenerCount()).toBe(0);
    expect(localessLiveEditActionMock).toHaveBeenCalledTimes(1);
  });

  it('does not subscribe when enableSync is false', async () => {
    enterEditorFrame();
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={false} />);
    await settle();

    bridge.emit({ type: 'change', documentId: 'doc-1', data: { title: 'Updated' } });
    await settle();
    expect(localessLiveEditActionMock).not.toHaveBeenCalled();
  });

  it('logs via console.error and does not throw when the action call rejects', async () => {
    enterEditorFrame();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    localessLiveEditActionMock.mockRejectedValueOnce(new Error('boom'));
    const bridge = mockWindowLocaless();
    render(<LiveEditListener id="doc-1" origin={ORIGIN} enableSync={true} />);
    await vi.waitFor(() => expect(bridge.listenerCount()).toBe(2));

    bridge.emit({ type: 'change', documentId: 'doc-1', data: { title: 'Updated' } });

    await vi.waitFor(() =>
      expect(errorSpy).toHaveBeenCalledWith('[Localess] LiveEditListener: failed to run live edit action', expect.any(Error))
    );
  });
});

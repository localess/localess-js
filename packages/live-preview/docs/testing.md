# Testing code that uses the package

Sync runs only in a browser, inside an iframe, once a script has loaded. In a test, fake that environment rather than the package's
functions: a mock of `isIframe` in your module does not reach the copy the package calls, so the test would check a stubbed value instead of
the code path.

## Faking the editor frame

With a DOM environment (`happy-dom` or `jsdom`). happy-dom by default does not load scripts and fires `error` on the tag as soon as it is
added, which is a failed load: the tag is removed and the test never sees it. Make its script fetch wait instead, as on a slow network, and
fire `load` or `error` yourself. jsdom fires neither, so it needs no setup.

```typescript
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSyncController } from '@localess/live-preview';

// happy-dom only: the sync script's fetch never answers
const settings = (window as any).happyDOM.settings;
settings.enableJavaScriptEvaluation = true;
settings.disableJavaScriptFileLoading = false;
settings.fetch.interceptor = { beforeAsyncRequest: () => new Promise(() => undefined) };

beforeEach(() => {
  // window.self !== window.top: the page is framed
  vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.getElementById('localess-js-sync')?.remove();
  delete window.localess;
});

it('applies an edit', async () => {
  const sync = createSyncController();
  sync.init('https://localess.test', true);

  // Stand in for the script, then report it loaded
  const listeners: Array<(event: any) => void> = [];
  window.localess = {
    version: 'v1',
    inEditor: true,
    on: () => () => undefined,
    onChange: callback => (listeners.push(callback), () => undefined),
    off: () => undefined,
  };
  document.getElementById('localess-js-sync')!.dispatchEvent(new Event('load'));
  await sync.ready();

  const render = vi.fn();
  sync.onDocument('doc-1', render);
  await sync.ready();
  listeners.forEach(listener => listener({ type: 'change', documentId: 'doc-1', data: { title: 'New' } }));
  expect(render).toHaveBeenCalledWith({ title: 'New' }, expect.anything());
});
```

Dispatch `error` instead of `load` to test the path where the script fails. The fetch never answers, so nothing is evaluated: the test
stands in for the script.

## Resetting state

- **Remove the `#localess-js-sync` tag and `window.localess` after each test**, as above. The script load is shared by every caller in the
  page, so it outlives a test, but only while its tag is in the page: once the tag is gone, the next call loads again.
- **A new controller per test**, rather than one shared across tests. To reset a shared one, call its `init` with sync off:
  `sync.init(origin, false)`.

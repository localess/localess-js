import { IMAGE_LOADER, ImageLoaderConfig } from '@angular/common';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';

import { SchemaComponent } from './components/schema.component';
import { LOCALESS_COMPONENTS, LOCALESS_FALLBACK_COMPONENT, withLocalessComponents } from './localess.components';
import { LOCALESS_CLIENT_CONFIG, LOCALESS_CONFIG, LOCALESS_LATEST_EDITS, LOCALESS_SYNC_READY } from './localess.config';
import { provideLocaless, provideLocalessClient } from './localess.providers';
import { LocalessContentService } from './services/content.service';

type ImageLoaderFn = (config: ImageLoaderConfig) => string;

/**
 * happy-dom's browser settings. With script loading off, its default, it fires `error` inside
 * `appendChild`, and a failed sync script tag is removed at once. Instead its fetch of a script never
 * answers, as on a slow network.
 */
const happyDomSettings = (window as unknown as { happyDOM: { settings: any } }).happyDOM.settings;
happyDomSettings.enableJavaScriptEvaluation = true;
happyDomSettings.disableJavaScriptFileLoading = false;
happyDomSettings.fetch.interceptor = { beforeAsyncRequest: () => new Promise(() => undefined) };

@Component({ selector: 'll-test-hero', template: '' })
class HeroComponent extends SchemaComponent {}

describe('provideLocaless', () => {
  const validOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };

  afterEach(() => vi.restoreAllMocks());

  it('throws when origin is missing', () => {
    expect(() => provideLocaless({ ...validOptions, origin: '' })).toThrowError("Localess Origin can't be empty");
  });

  it('throws when spaceId is missing', () => {
    expect(() => provideLocaless({ ...validOptions, spaceId: '' })).toThrowError("Localess Space ID can't be empty");
  });

  it('drops a token it is given, as from a shared object', () => {
    const shared = { ...validOptions, token: 'prv_previewtoken' };
    TestBed.configureTestingModule({ providers: [provideLocaless(shared)] });

    expect(TestBed.inject(LOCALESS_CONFIG)).not.toHaveProperty('token');
  });

  it('returns providers when options are valid', () => {
    const providers = provideLocaless(validOptions);
    expect(providers.length).toBeGreaterThan(0);
  });

  it.each([
    ['a component', HeroComponent, HeroComponent],
    ['false', false as const, false],
    ['nothing', undefined, null],
  ])('registers the fallback given to withLocalessComponents: %s', (_, fallback, expected) => {
    TestBed.configureTestingModule({
      providers: [provideLocaless(validOptions, withLocalessComponents({}, fallback))],
    });

    expect(TestBed.inject(LOCALESS_FALLBACK_COMPONENT, null, { optional: true })).toBe(expected);
  });

  it('registers components supplied via withLocalessComponents', () => {
    TestBed.configureTestingModule({
      providers: [provideLocaless(validOptions, withLocalessComponents({ hero: HeroComponent }))],
    });

    expect(TestBed.inject(LOCALESS_COMPONENTS)).toEqual({ hero: HeroComponent });
  });

  it('does not inject the sync script when enableSync is not set', () => {
    TestBed.configureTestingModule({ providers: [provideLocaless(validOptions)] });
    TestBed.inject(ApplicationRef);

    expect(document.getElementById('localess-js-sync')).toBeNull();
  });

  it('waits for application stability before loading the sync script', async () => {
    // The sync script hooks every [data-ll-id] the moment the editor pongs, so loading it
    // during bootstrap raced the first render and left late-created elements unhooked.
    let stable: (() => void) | undefined;
    const whenStable = vi
      .spyOn(ApplicationRef.prototype, 'whenStable')
      .mockImplementation(() => new Promise<void>(resolve => (stable = resolve)));
    TestBed.configureTestingModule({ providers: [provideLocaless({ ...validOptions, enableSync: true })] });

    // Injecting the token must not be what triggers the load, and the load must not have
    // happened yet either — the app is still unstable.
    const syncReady = TestBed.inject(LOCALESS_SYNC_READY);
    await Promise.resolve();
    expect(whenStable).toHaveBeenCalled();
    expect(document.getElementById('localess-js-sync')).toBeNull();

    stable!();
    await syncReady;

    // Not framed in the test environment, so loadLocalessSync no-ops rather than injecting —
    // what matters is that it was not reached until stability, and that it resolves.
    await expect(syncReady).resolves.toBeUndefined();
  });

  it('records the latest edit per document once the script is ready, and forgets them on reconnect', async () => {
    vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const on = (types: string | string[], callback: (event: unknown) => void) => {
      for (const type of Array.isArray(types) ? types : [types]) {
        (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(callback);
      }
      return () => undefined;
    };
    const emit = (event: { type: string; documentId?: string; data?: unknown }) =>
      listeners.get(event.type)?.forEach(callback => callback(event));
    // Already present, so loadLocalessSync resolves without injecting a script tag.
    window.localess = { on, onChange: (callback: (event: unknown) => void) => on(['input', 'change'], callback), off: vi.fn() } as never;
    vi.spyOn(ApplicationRef.prototype, 'whenStable').mockResolvedValue();
    TestBed.configureTestingModule({ providers: [provideLocaless({ ...validOptions, enableSync: true })] });

    await TestBed.inject(LOCALESS_SYNC_READY);
    const latestEdits = TestBed.inject(LOCALESS_LATEST_EDITS);
    const edit = { type: 'change', documentId: 'doc-1', data: { title: 'Unsaved' } };
    emit(edit);
    expect(latestEdits.get('doc-1')).toEqual(edit);

    emit({ type: 'pong' });
    expect(latestEdits.size).toBe(0);
    delete (window as { localess?: unknown }).localess;
  });

  it('passes debug through to the sync script', async () => {
    vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
    vi.spyOn(ApplicationRef.prototype, 'whenStable').mockResolvedValue();
    TestBed.configureTestingModule({ providers: [provideLocaless({ ...validOptions, enableSync: true, debug: true })] });

    TestBed.inject(LOCALESS_SYNC_READY);

    await vi.waitFor(() => expect(document.getElementById('localess-js-sync')?.getAttribute('data-debug')).toBe('true'));
    document.getElementById('localess-js-sync')?.remove();
  });
});

describe('provideLocaless — configuration message', () => {
  const options = { origin: 'https://cms.example.com', spaceId: 'space-1', debug: true };

  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.spyOn(console, 'groupCollapsed').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  function printed(...providers: ReturnType<typeof provideLocaless>[]): string[] {
    TestBed.configureTestingModule({ providers });
    TestBed.inject(ApplicationRef);
    return vi.mocked(console.log).mock.calls.map(([text]) => String(text));
  }

  it('prints the settings when the app starts', () => {
    const [body] = printed(provideLocaless(options, withLocalessComponents({ hero: HeroComponent }, HeroComponent)));

    expect(console.groupCollapsed).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\[Localess\] @localess\/angular \S+ configuration$/)
    );
    expect(body).not.toMatch(/ (Token|Version|Cache) /);
    expect(body).toMatch(/ Components +1 registered\n/);
    expect(body).toMatch(/ Fallback +HeroComponent\n/);
  });

  it.each([
    [false as const, 'disabled: unknown blocks render nothing'],
    [undefined, 'message naming the schema (default)'],
  ])('prints the fallback %s', (fallback, expected) => {
    expect(printed(provideLocaless(options, withLocalessComponents({ hero: HeroComponent }, fallback)))[0]).toContain(expected);
  });

  it('prints one message when the server configuration overrides the options, with the components it keeps', () => {
    const bodies = printed(
      provideLocaless(options, withLocalessComponents({ hero: HeroComponent })),
      provideLocaless({ ...options, origin: 'https://internal.example.com' })
    );

    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain('https://internal.example.com');
    expect(bodies[0]).toMatch(/ Components +1 registered\n/);
  });

  it('prints nothing in a worker thread, where `ng build` prerenders', () => {
    const { process } = globalThis as unknown as { process: { getBuiltinModule: (id: string) => unknown } };
    vi.spyOn(process, 'getBuiltinModule').mockReturnValue({ isMainThread: false });

    expect(printed(provideLocaless(options))).toEqual([]);
  });

  it('prints nothing in a unit test without `debug`, though Angular runs in development mode there', () => {
    expect(printed(provideLocaless({ ...options, debug: false }))).toEqual([]);
    expect(console.groupCollapsed).not.toHaveBeenCalled();
  });
});

describe('provideLocalessClient', () => {
  const space = { origin: 'https://cms.example.com', spaceId: 'space-1' };

  beforeEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('localess.config.printed')];
    vi.spyOn(console, 'groupCollapsed').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  function printed(...providers: ReturnType<typeof provideLocaless>[]): string[] {
    TestBed.configureTestingModule({ providers });
    TestBed.inject(ApplicationRef);
    return vi.mocked(console.log).mock.calls.map(([text]) => String(text));
  }

  it('throws when token is missing', () => {
    expect(() => provideLocalessClient({ token: '' })).toThrowError("Localess Token can't be empty");
  });

  it('throws for a token that cannot work, and for drafts with a Public token', () => {
    expect(() => provideLocalessClient({ token: 'mgt_managementtoken' })).toThrowError(/Management token/);
    expect(() => provideLocalessClient({ token: 'pub_publictoken', version: 'draft' })).toThrowError(
      /^\[Localess\] provideLocalessClient\(\) "token": `version: 'draft'` needs a Preview token/
    );
  });

  it('throws for a Preview token in the browser, unless it is allowed there', () => {
    expect(() => provideLocalessClient({ token: 'prv_previewtoken' })).toThrowError(
      /^\[Localess\] provideLocalessClient\(\) "token": A Preview token \(`prv_…`\) can't be used in the browser/
    );
    expect(() =>
      provideLocalessClient({ token: 'prv_previewtoken', version: 'draft', dangerouslyAllowPreviewTokenInBrowser: true })
    ).not.toThrow();
  });

  it('takes a Preview token on a server', () => {
    vi.stubGlobal('window', undefined);
    try {
      expect(() => provideLocalessClient({ token: 'prv_previewtoken', version: 'draft' })).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('gives the services the client, in the space of provideLocaless()', async () => {
    const fetch = vi.fn((_url: string) => Promise.resolve(Response.json({})));
    TestBed.configureTestingModule({
      providers: [provideLocaless(space), provideLocalessClient({ token: 'pub_token123', fetch: fetch as never })],
    });

    await TestBed.inject(LocalessContentService).links();

    expect(String(fetch.mock.calls[0][0])).toMatch(
      /^https:\/\/cms\.example\.com\/api\/cdn\/v1\/spaces\/space-1\/links\?token=pub_token123/
    );
  });

  it('needs provideLocaless()', () => {
    TestBed.configureTestingModule({ providers: [provideLocalessClient({ token: 'pub_token123' })] });

    expect(() => TestBed.inject(ApplicationRef)).toThrowError(/takes `origin` and `spaceId` from provideLocaless\(\)/);
  });

  it('prints how it fetches, after how the app renders', () => {
    const bodies = printed(provideLocaless({ ...space, debug: true }), provideLocalessClient({ token: 'pub_token123', cacheTTL: 60 }));

    expect(vi.mocked(console.groupCollapsed).mock.calls.map(([title]) => title)).toEqual([
      expect.stringMatching(/^\[Localess\] @localess\/angular \S+ configuration/),
      expect.stringMatching(/^\[Localess\] @localess\/angular \S+ client configuration$/),
    ]);
    expect(bodies[1]).toMatch(/ Token +Public, published content only\n/);
    expect(bodies[1]).toMatch(/ Cache +1 minute\n/);
    expect(bodies[1]).not.toContain('token123');
    expect(bodies[1]).not.toMatch(/ Components /);
  });

  it('is replaced by a later one, as in the server configuration, and prints that one alone', () => {
    const bodies = printed(
      provideLocaless({ ...space, debug: true }),
      provideLocalessClient({ token: 'pub_token123' }),
      provideLocalessClient({ token: 'prv_token123', version: 'draft', dangerouslyAllowPreviewTokenInBrowser: true })
    );

    expect(TestBed.inject(LOCALESS_CLIENT_CONFIG)).toMatchObject({ token: 'prv_token123', version: 'draft' });
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toMatch(/ Token +Preview, can read drafts\n +Version +draft\n/);
  });
});

describe('provideLocaless — IMAGE_LOADER', () => {
  const validOptions = { origin: 'https://cms.example.com', spaceId: 'space-1' };
  const assetSrc = 'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1';

  function loader(options = validOptions): ImageLoaderFn {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideLocaless(options)] });
    return TestBed.inject(IMAGE_LOADER);
  }

  it('leaves a non-asset URL untouched', () => {
    expect(loader()({ src: 'https://cdn.example.com/logo.svg', width: 200 })).toBe('https://cdn.example.com/logo.svg');
  });

  it('leaves an asset URL from a different space untouched', () => {
    const other = 'https://cms.example.com/api/cdn/v1/spaces/space-2/assets/asset-1';

    expect(loader()({ src: other, width: 200 })).toBe(other);
  });

  it('appends the width Angular supplies for a srcset entry', () => {
    expect(loader()({ src: assetSrc, width: 640 })).toBe(`${assetSrc}?w=640`);
  });

  it('still transforms an asset URL on the pre-5.0 /api/v1 path, which the platform keeps serving', () => {
    const legacy = 'https://cms.example.com/api/v1/spaces/space-1/assets/asset-1';

    expect(loader()({ src: legacy, width: 640 })).toBe(`${legacy}?w=640`);
  });

  // The prefix used to keep the trailing slash while @localess/client strips it, so no asset URL
  // matched and every transform was silently dropped.
  it('still applies transforms when the origin has a trailing slash', () => {
    expect(loader({ ...validOptions, origin: 'https://cms.example.com/' })({ src: assetSrc, width: 640 })).toBe(`${assetSrc}?w=640`);
  });

  it('returns the bare URL when there is nothing to append', () => {
    // Angular builds the `src` attribute with no width and no loaderParams.
    expect(loader()({ src: assetSrc })).toBe(assetSrc);
  });

  it('honours loaderParams on the width-less src call', () => {
    // The regression this guards: `src` used to fall through to the raw original whenever
    // width was absent, which for `getRewrittenSrc()` is *always*.
    expect(loader()({ src: assetSrc, loaderParams: { w: 1200, q: 70 } })).toBe(`${assetSrc}?w=1200&q=70`);
  });

  it('reaches every transform parameter through loaderParams', () => {
    const url = loader()({ src: assetSrc, loaderParams: { h: 300, q: 70, f: 'avif', fit: 'inside', thumbnail: true } });

    expect(url).toBe(`${assetSrc}?h=300&q=70&f=avif&fit=inside&thumbnail`);
  });

  it('supports an explicit format as a no-convert resize request', () => {
    expect(loader()({ src: assetSrc, loaderParams: { w: 400, f: 'jpeg' } })).toBe(`${assetSrc}?w=400&f=jpeg`);
  });

  it("lets Angular's per-entry width win over a w in loaderParams", () => {
    // srcset entries exist to vary the width; a fixed loaderParams `w` must not flatten them.
    expect(loader()({ src: assetSrc, width: 640, loaderParams: { w: 1200, q: 70 } })).toBe(`${assetSrc}?w=640&q=70`);
  });

  it('discards the height Angular derives from the aspect ratio', () => {
    // Sending both w and h would switch the API from width-only scaling to a fit crop.
    expect(loader()({ src: assetSrc, width: 640, height: 480 })).toBe(`${assetSrc}?w=640`);
  });

  it('still honours an explicit h from loaderParams alongside the derived width', () => {
    expect(loader()({ src: assetSrc, width: 640, height: 480, loaderParams: { h: 200, fit: 'inside' } })).toBe(
      `${assetSrc}?w=640&h=200&fit=inside`
    );
  });

  it('does not mutate the caller loaderParams object', () => {
    const loaderParams = { q: 70 };
    loader()({ src: assetSrc, width: 640, loaderParams });

    expect(loaderParams).toEqual({ q: 70 });
  });
});

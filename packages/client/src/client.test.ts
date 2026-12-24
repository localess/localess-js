import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { LocalessApiError, localessClient, LocalessNetworkError } from './client.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('localessClient', () => {
  const baseOptions = {
    origin: 'https://cms.example.com/',
    spaceId: 'space-1',
    token: 'prv_token123',
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('token check', () => {
    it('throws when created with a token that cannot work, before any request', () => {
      expect(() => localessClient({ ...baseOptions, token: 'flXVeAzOYCarsy3pYZt8' })).toThrow(
        /^\[Localess\] The token is not a Localess API token/
      );
      expect(() => localessClient({ ...baseOptions, token: 'mgt_token123' })).toThrow(/Management token/);
      expect(() => localessClient({ ...baseOptions, token: 'pub_token123', version: 'draft' })).toThrow(
        /^\[Localess\] `version: 'draft'` needs a Preview token/
      );
      expect(fetch).not.toHaveBeenCalled();
    });

    it('takes a Public and a Preview token on a server, and drafts with a Preview one', () => {
      expect(() => localessClient({ ...baseOptions, token: 'pub_token123' })).not.toThrow();
      expect(() => localessClient({ ...baseOptions, token: 'prv_token123' })).not.toThrow();
      expect(() => localessClient({ ...baseOptions, token: 'prv_token123', version: 'draft' })).not.toThrow();
    });

    it('takes a Public token in a browser, and throws for a Preview one', () => {
      vi.stubGlobal('window', {});

      expect(() => localessClient({ ...baseOptions, token: 'pub_token123' })).not.toThrow();
      expect(() => localessClient({ ...baseOptions, token: 'prv_token123' })).toThrow(
        /^\[Localess\] A Preview token \(`prv_…`\) can't be used in the browser/
      );
      expect(() => localessClient({ ...baseOptions, token: 'prv_token123', version: 'draft' })).toThrow(/can't be used in the browser/);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('takes a Preview token in a browser with dangerouslyAllowPreviewTokenInBrowser, and warns once', async () => {
      vi.resetModules();
      const { localessClient: freshClient } = await import('./client.js');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      const allowed = { ...baseOptions, dangerouslyAllowPreviewTokenInBrowser: true };
      freshClient(allowed);
      vi.stubGlobal('window', {});
      freshClient({ ...allowed, token: 'pub_token123' });
      expect(warn).not.toHaveBeenCalled();

      freshClient(allowed);
      freshClient({ ...allowed, version: 'draft' });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(
        /^\[Localess\] A Preview token \(`prv_…`\) is used in the browser, as `dangerouslyAllowPreviewTokenInBrowser` allows/
      );
    });
  });

  it('sends the current package version in the X-Localess-Agent-Version header', async () => {
    (fetch as any).mockResolvedValue(jsonResponse({}));
    const client = localessClient(baseOptions);

    await client.getLinks();

    const requestInit = (fetch as any).mock.calls[0][1] as RequestInit;
    expect((requestInit.headers as Record<string, string>)['X-Localess-Agent-Version']).toBe(packageJson.version);
  });

  it('normalizes a trailing slash in the origin', async () => {
    (fetch as any).mockResolvedValue(jsonResponse({}));
    const client = localessClient(baseOptions);

    await client.getLinks();

    const url = (fetch as any).mock.calls[0][0] as string;
    expect(url.startsWith('https://cms.example.com/api/')).toBe(true);
  });

  describe('getLinks', () => {
    it('builds the URL with kind, parentSlug and excludeChildren params', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({ items: [] }));
      const client = localessClient(baseOptions);

      const result = await client.getLinks({ kind: 'document', parentSlug: 'legal/policy', excludeChildren: true });

      expect(fetch).toHaveBeenCalledWith(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/links?token=prv_token123&kind=document&parentSlug=legal%2Fpolicy&excludeChildren=true',
        expect.any(Object)
      );
      expect(result).toEqual({ items: [] });
    });

    it('asks for the published list by default: no version param', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      await localessClient(baseOptions).getLinks();
      expect((fetch as any).mock.calls[0][0]).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/links?token=prv_token123');
    });

    it('asks for the draft list (every document) when the client is set to version draft', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      await localessClient({ ...baseOptions, version: 'draft' }).getLinks({ kind: 'document' });
      expect((fetch as any).mock.calls[0][0]).toBe(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/links?token=prv_token123&kind=document&version=draft'
      );
    });

    it('asks for the draft list per call, and caches it apart from the published one', async () => {
      (fetch as any).mockImplementation(async (url: string) => jsonResponse({ draft: url.includes('version=draft') }));
      const client = localessClient(baseOptions);
      expect(await client.getLinks({ version: 'draft' })).toEqual({ draft: true });
      expect(await client.getLinks()).toEqual({ draft: false });
      expect((fetch as any).mock.calls.map((call: unknown[]) => call[0])).toEqual([
        'https://cms.example.com/api/cdn/v1/spaces/space-1/links?token=prv_token123&version=draft',
        'https://cms.example.com/api/cdn/v1/spaces/space-1/links?token=prv_token123',
      ]);
    });

    it('caches responses for identical requests', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({ items: [] }));
      const client = localessClient(baseOptions);

      await client.getLinks();
      await client.getLinks();

      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('does not cache when cacheTTL is false', async () => {
      // Return a fresh Response per call - a real Response body can only be read once,
      // so reusing the same instance across calls would make the 2nd .json() throw.
      (fetch as any).mockImplementation(() => Promise.resolve(jsonResponse({ items: [] })));
      const client = localessClient({ ...baseOptions, cacheTTL: false });

      const first = await client.getLinks();
      const second = await client.getLinks();

      expect(fetch).toHaveBeenCalledTimes(2);
      expect(first).toEqual({ items: [] });
      expect(second).toEqual({ items: [] });
    });

    it('rejects and logs on network error', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const originalError = new Error('network down');
      (fetch as any).mockRejectedValue(originalError);
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessNetworkError);
      expect(error.cause).toBe(originalError);
      expect(error.origin).toBe('https://cms.example.com');
      expect(error.hint).toContain('firewall');
      expect(error.url).not.toContain('prv_token123');
      expect(errorSpy).toHaveBeenCalled();
    });

    it('rejects with LocalessApiError on a non-2xx response, with a status-specific hint and a redacted url', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('Unauthorized', { status: 401, statusText: 'Unauthorized' }));
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.status).toBe(401);
      expect(error.hint).toContain('Missing or invalid API token');
      expect(error.hint).toContain('https://cms.example.com/features/spaces/space-1/settings/tokens');
      expect(error.url).not.toContain('prv_token123');
      expect(error.url).toContain('token=***');
      expect(errorSpy).toHaveBeenCalled();
    });

    it('includes the API response body and its message in the hint on a 403', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Space access denied' }), { status: 403, statusText: 'Forbidden' })
      );
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.body).toEqual({ message: 'Space access denied' });
      expect(error.hint).toContain("type doesn't allow this request");
      expect(error.hint).toContain('https://cms.example.com/features/spaces/space-1/settings/tokens');
      expect(error.hint).toContain('Space access denied');
    });

    it('includes the API response body message and status code in the hint', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Token type not allowed for this request', status: 'PERMISSION_DENIED' }), {
          status: 403,
          statusText: 'Forbidden',
        })
      );
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.body).toEqual({ message: 'Token type not allowed for this request', status: 'PERMISSION_DENIED' });
      expect(error.hint).toContain('Token type not allowed for this request');
      expect(error.hint).toContain('PERMISSION_DENIED');
    });

    it('includes the reason, required token types, and API hint from body.details on a 403', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(
          JSON.stringify({
            details: {
              requiredTypes: ['preview'],
              reason: 'This request asks for `version=draft`, which requires a preview token.',
              hint: 'Use a token of one of the required types.',
            },
            message: 'Token type not allowed for this request',
            status: 'PERMISSION_DENIED',
          }),
          { status: 403, statusText: 'Forbidden' }
        )
      );
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.hint).toContain('needs a Preview token');
      expect(error.hint).toContain('Token type not allowed for this request');
      expect(error.hint).toContain('Reason: This request asks for `version=draft`');
      expect(error.hint).toContain('Required token type(s): preview.');
      expect(error.hint).toContain('Use a token of one of the required types.');

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('Reason');
      expect(logged).toContain('token type(s): preview');
    });

    it('names the token types on a 401 and shows the API hint for a Management token', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(
          JSON.stringify({
            message: 'Missing or invalid API token',
            status: 'UNAUTHENTICATED',
            details: { hint: 'Management tokens go in the Authorization header on /api/management/v1.' },
          }),
          { status: 401, statusText: 'Unauthorized' }
        )
      );
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.hint).toContain('Public token');
      expect(error.hint).toContain('Preview token');
      expect(error.hint).toContain("Management tokens don't work here");
      expect(error.hint).toContain('Missing or invalid API token');
      expect(error.hint).toContain('Management tokens go in the Authorization header on /api/management/v1.');
      expect(error.hint).toContain('https://cms.example.com/features/spaces/space-1/settings/tokens');
    });

    it.each([401, 403])('ends the hint with the tokens URL on a %i, after the API response', async status => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Missing or invalid API token', status: 'UNAUTHENTICATED' }), { status })
      );
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error.hint).toMatch(/in its own space only\.|Public or Preview token\./);
      expect(error.hint).toContain('API response: "Missing or invalid API token" (UNAUTHENTICATED). ');
      expect(error.hint.endsWith("Manage this space's tokens: https://cms.example.com/features/spaces/space-1/settings/tokens")).toBe(true);
    });

    it('computes a rate-limit hint on a 429', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 429, statusText: 'Too Many Requests' }));
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error.hint).toContain('Rate limited');
      expect(error.body).toBeUndefined();
    });

    it('computes a transient-server-error hint on a 5xx', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 503, statusText: 'Service Unavailable' }));
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error.hint).toContain('transient');
    });

    it('falls back to a generic hint for an uncovered status code', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 418, statusText: "I'm a teapot" }));
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error.hint).toContain('Unexpected response');
    });

    it('captures a non-JSON response body as raw text', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('upstream timeout', { status: 502, statusText: 'Bad Gateway' }));
      const client = localessClient(baseOptions);

      const error = await client.getLinks().catch(e => e);

      expect(error.body).toBe('upstream timeout');
      expect(error.hint).toContain('upstream timeout');
    });
  });

  describe('boxed error console output', () => {
    const originalIsTTY = process.stdout.isTTY;

    afterEach(() => {
      process.stdout.isTTY = originalIsTTY;
    });

    it('logs a boxed error message for a LocalessApiError', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Space access denied' }), { status: 403, statusText: 'Forbidden' })
      );
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('┌');
      expect(logged).toContain('Localess API Error — getLinks');
      expect(logged).toContain('Status');
      expect(logged).toContain('403');
      expect(logged).toContain('Hint');
      expect(logged).toContain("type doesn't allow this request");
    });

    it('logs a boxed error message with a Code row when the body carries a status code', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Token type not allowed for this request', status: 'PERMISSION_DENIED' }), {
          status: 403,
          statusText: 'Forbidden',
        })
      );
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('Code');
      expect(logged).toContain('PERMISSION_DENIED');
    });

    describe('for a document that does not exist', () => {
      const details = 'This document has no published version. Publish it.';
      const missing = (extra: object = {}) =>
        new Response(JSON.stringify({ message: 'Content not found', status: 'NOT_FOUND', ...extra }), {
          status: 404,
          statusText: 'Not Found',
        });

      it.each(['getContentBySlug', 'getContentById'] as const)('logs one line from %s, without the token or a box', async method => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        (fetch as any).mockImplementation(() => Promise.resolve(missing({ details })));

        const error = await localessClient(baseOptions)
          [method]('old-page')
          .catch(e => e);

        expect(error).toBeInstanceOf(LocalessApiError);
        expect(error.hint).toContain(details);
        expect(errorSpy).not.toHaveBeenCalled();
        expect(warnSpy).toHaveBeenCalledTimes(1);
        const line = warnSpy.mock.calls[0].join(' ');
        expect(line).toContain(`${method}: 404, ${details}`);
        expect(line).toContain('/old-page?token=***');
        expect(line).not.toContain(baseOptions.token);
        expect(line).not.toContain('\n');
      });

      it('logs the line for an answer without details', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        (fetch as any).mockResolvedValue(missing());

        await localessClient(baseOptions)
          .getContentBySlug('old-page')
          .catch(() => {});

        expect(warnSpy.mock.calls[0][1]).toContain('getContentBySlug: 404, Content not found.');
      });

      it('still logs the box for a 404 that is not from Localess, or not about a document', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        (fetch as any).mockResolvedValueOnce(new Response('<h1>Not Found</h1>', { status: 404, statusText: 'Not Found' }));
        (fetch as any).mockResolvedValueOnce(missing({ message: 'Translations not found' }));
        const client = localessClient(baseOptions);

        await client.getContentBySlug('home').catch(() => {});
        await client.getTranslations('en').catch(() => {});

        expect(errorSpy).toHaveBeenCalledTimes(2);
        for (const call of errorSpy.mock.calls) expect(call[1]).toContain('┌');
      });
    });

    it('logs a boxed error message for a LocalessNetworkError', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockRejectedValue(new Error('network down'));
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('┌');
      expect(logged).toContain('Localess Network Error — getLinks');
      expect(logged).toContain('Origin');
      expect(logged).toContain('Cause');
      expect(logged).toContain('network down');
    });

    it('includes ANSI color codes when running in a color-capable TTY', async () => {
      process.stdout.isTTY = true;
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 500, statusText: 'Internal Server Error' }));
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('\x1b[');
      expect(errorSpy.mock.calls[0][0]).toContain('\x1b[');
    });

    it('omits ANSI color codes when NO_COLOR is set, even in a TTY', async () => {
      process.stdout.isTTY = true;
      vi.stubEnv('NO_COLOR', '1');
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 500, statusText: 'Internal Server Error' }));
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('┌');
      expect(logged).not.toContain('\x1b[');

      vi.unstubAllEnvs();
    });

    it('omits ANSI color codes when NEXT_RUNTIME is set, even in a TTY', async () => {
      process.stdout.isTTY = true;
      vi.stubEnv('NEXT_RUNTIME', 'nodejs');
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 500, statusText: 'Internal Server Error' }));
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      expect(logged).toContain('┌');
      expect(logged).not.toContain('\x1b[');

      vi.unstubAllEnvs();
    });

    it('wraps a long hint across multiple box lines', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 403, statusText: 'Forbidden' }));
      const client = localessClient(baseOptions);

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      const lines = logged.split('\n');
      const hintLineIndex = lines.findIndex(l => l.includes('Hint'));

      expect(hintLineIndex).toBeGreaterThanOrEqual(0);
      // At least one wrapped continuation line before the box's bottom border.
      expect(lines.length).toBeGreaterThan(hintLineIndex + 2);
    });

    it('wraps a long URL without breaking the box border alignment', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('', { status: 403, statusText: 'Forbidden' }));
      const client = localessClient({
        ...baseOptions,
        spaceId: 'a-deliberately-long-space-id-to-push-the-url-well-past-the-box-width',
      });

      await client.getLinks().catch(() => {});

      const logged = errorSpy.mock.calls[0][1] as string;
      // First line is the "<methodLabel> error :" prefix, not part of the box itself.
      const boxLines = logged.split('\n').slice(1);

      expect(boxLines.length).toBeGreaterThan(1);
      // Every box line (top/bottom border, title, divider, and content rows) must be the
      // same total width — otherwise the right-hand border no longer lines up.
      const widths = new Set(boxLines.map(l => l.length));
      expect(widths.size).toBe(1);
    });
  });

  describe('URL encoding of caller values', () => {
    const base = 'https://cms.example.com/api/cdn/v1/spaces/space-1';
    const requested = () => (fetch as any).mock.calls[0][0] as string;

    it('encodes slug segments, keeping / between them', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      await localessClient(baseOptions).getContentBySlug('blog/café & co');

      expect(requested()).toBe(`${base}/contents/slugs/blog/caf%C3%A9%20%26%20co?token=prv_token123`);
    });

    // A visitor-controlled catch-all route must not be able to add query parameters or cut off
    // the token: the whole value stays inside the path segment.
    it.each(['home?version=draft&x=', 'a#b'])('keeps %s inside the slug path', async slug => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      await localessClient(baseOptions).getContentBySlug(slug);

      const url = new URL(requested());
      expect(url.searchParams.get('token')).toBe('prv_token123');
      expect(url.searchParams.get('version')).toBeNull();
      expect(url.hash).toBe('');
    });

    // `URL` resolves dot segments (encoded or not), which would send the token to another endpoint,
    // e.g. ../../schemas. No document can have such a slug, so it is a 404 without a request.
    it.each(['..', '../../schemas', 'blog/./post', 'a//b', '', 'blog/'])('rejects %j as not found without a request', async slug => {
      const error = await localessClient(baseOptions)
        .getContentBySlug(slug)
        .catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.status).toBe(404);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('encodes the id, locales and asset ids', async () => {
      (fetch as any).mockImplementation(() => Promise.resolve(jsonResponse({})));
      const client = localessClient(baseOptions);

      await client.getContentById('a/b', { locale: 'en&x=1' });
      await client.getTranslations('de/../x');

      expect((fetch as any).mock.calls[0][0]).toBe(`${base}/contents/a%2Fb?token=prv_token123&locale=en%26x%3D1`);
      expect((fetch as any).mock.calls[1][0]).toBe(`${base}/translations/de%2F..%2Fx?token=prv_token123`);
      expect(client.assetLink('a/b')).toBe(`${base}/assets/a%2Fb`);
      expect(client.assetOriginalLink('a/b')).toBe(`${base}/assets/a%2Fb/original`);
      expect(client.assetDownloadLink('a/b')).toBe(`${base}/assets/a%2Fb/download`);
    });
  });

  describe('getContentBySlug', () => {
    it('builds the URL with version, locale and resolve params', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({ _id: 'c1' }));
      const client = localessClient(baseOptions);

      await client.getContentBySlug('home', {
        version: 'draft',
        locale: 'en',
        resolveReference: true,
        resolveLink: true,
        resolveAsset: true,
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/contents/slugs/home?token=prv_token123&version=draft&locale=en&resolveReference=true&resolveLink=true&resolveAsset=true',
        expect.any(Object)
      );
    });

    it('uses the client-level version when no param version is given', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      const client = localessClient({ ...baseOptions, version: 'draft' });

      await client.getContentBySlug('home');

      const url = (fetch as any).mock.calls[0][0] as string;
      expect(url).toContain('version=draft');
    });

    it('lets the param version override the client-level version', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      const client = localessClient({ ...baseOptions, version: 'draft' });

      await client.getContentBySlug('home', { version: 'draft' });

      const url = (fetch as any).mock.calls[0][0] as string;
      expect((url.match(/version=draft/g) ?? []).length).toBe(1);
    });

    it('rejects and logs on network error, wrapped as LocalessNetworkError', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockRejectedValue(new Error('boom'));
      const client = localessClient(baseOptions);

      const error = await client.getContentBySlug('home').catch(e => e);

      expect(error).toBeInstanceOf(LocalessNetworkError);
      expect(error.cause).toBeInstanceOf(Error);
      expect(errorSpy).toHaveBeenCalled();
    });

    it('rejects with LocalessApiError on a non-2xx response, with a 404 hint and redacted url', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('Not Found', { status: 404, statusText: 'Not Found' }));
      const client = localessClient(baseOptions);

      const error = await client.getContentBySlug('missing').catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.status).toBe(404);
      expect(error.hint).toContain('Resource not found');
      expect(error.url).not.toContain('prv_token123');
    });
  });

  describe('getContentById', () => {
    it('builds the URL with the content id', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({ _id: 'c1' }));
      const client = localessClient(baseOptions);

      await client.getContentById('c1', { locale: 'de' });

      expect(fetch).toHaveBeenCalledWith(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/contents/c1?token=prv_token123&locale=de',
        expect.any(Object)
      );
    });

    it('builds the URL with the resolveAsset param', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({ _id: 'c1' }));
      const client = localessClient(baseOptions);

      await client.getContentById('c1', { resolveAsset: true });

      expect(fetch).toHaveBeenCalledWith(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/contents/c1?token=prv_token123&resolveAsset=true',
        expect.any(Object)
      );
    });

    it('rejects with LocalessApiError on a non-2xx response, with a 5xx hint', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('Server Error', { status: 500, statusText: 'Internal Server Error' }));
      const client = localessClient(baseOptions);

      const error = await client.getContentById('c1').catch(e => e);

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.status).toBe(500);
      expect(error.hint).toContain('transient');
    });

    it('rejects and logs on network error, wrapped as LocalessNetworkError', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockRejectedValue(new Error('boom'));
      const client = localessClient(baseOptions);

      const error = await client.getContentById('c1').catch(e => e);

      expect(error).toBeInstanceOf(LocalessNetworkError);
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('getTranslations', () => {
    it('builds the URL with the locale and version', async () => {
      (fetch as any).mockResolvedValue(jsonResponse({}));
      const client = localessClient(baseOptions);

      await client.getTranslations('en', { version: 'draft' });

      expect(fetch).toHaveBeenCalledWith(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/translations/en?token=prv_token123&version=draft',
        expect.any(Object)
      );
    });

    it('rejects and logs on network error, wrapped as LocalessNetworkError', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockRejectedValue(new Error('boom'));
      const client = localessClient(baseOptions);

      const error = await client.getTranslations('en').catch(e => e);

      expect(error).toBeInstanceOf(LocalessNetworkError);
      expect(error.url).not.toContain('prv_token123');
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('syncScriptUrl', () => {
    it('returns the sync script URL for the normalized origin', () => {
      const client = localessClient(baseOptions);
      expect(client.syncScriptUrl()).toBe('https://cms.example.com/scripts/sync-v1.js');
    });
  });

  describe('assetLink', () => {
    it('builds a link from an asset URI string', () => {
      const client = localessClient(baseOptions);
      expect(client.assetLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1');
    });

    it('builds a link from a ContentAsset object', () => {
      const client = localessClient(baseOptions);
      expect(client.assetLink({ kind: 'asset', uri: 'asset-1' })).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1');
    });

    it('appends transform params as a query string', () => {
      const client = localessClient(baseOptions);
      expect(client.assetLink('asset-1', { w: 800, h: 600 })).toBe(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1?w=800&h=600'
      );
    });
  });

  describe('assetOriginalLink', () => {
    it('builds a link from an asset URI string', () => {
      const client = localessClient(baseOptions);
      expect(client.assetOriginalLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/original');
    });

    it('builds a link from a ContentAsset object', () => {
      const client = localessClient(baseOptions);
      expect(client.assetOriginalLink({ kind: 'asset', uri: 'asset-1' })).toBe(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/original'
      );
    });

    it('differs from assetLink, which returns a re-encoded rendition', () => {
      const client = localessClient(baseOptions);
      expect(client.assetOriginalLink('asset-1')).not.toBe(client.assetLink('asset-1'));
    });
  });

  describe('assetDownloadLink', () => {
    it('builds a link from an asset URI string', () => {
      const client = localessClient(baseOptions);
      expect(client.assetDownloadLink('asset-1')).toBe('https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/download');
    });

    it('builds a link from a ContentAsset object', () => {
      const client = localessClient(baseOptions);
      expect(client.assetDownloadLink({ kind: 'asset', uri: 'asset-1' })).toBe(
        'https://cms.example.com/api/cdn/v1/spaces/space-1/assets/asset-1/download'
      );
    });

    it('appends no query string', () => {
      const client = localessClient(baseOptions);
      expect(client.assetDownloadLink('asset-1')).not.toContain('?');
    });
  });

  it('logs debug information when debug is enabled', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    (fetch as any).mockResolvedValue(jsonResponse({}));
    const client = localessClient({ ...baseOptions, debug: true });

    await client.getLinks();

    expect(logSpy).toHaveBeenCalled();
  });

  // A preview site's client reads drafts, but a call may want what visitors see (and the other way round).
  describe('version: the call wins over the client, either way', () => {
    const calls = {
      getLinks: (client: ReturnType<typeof localessClient>, version?: 'draft' | 'published') => client.getLinks({ version }),
      getContentBySlug: (client: ReturnType<typeof localessClient>, version?: 'draft' | 'published') =>
        client.getContentBySlug('home', { version }),
      getContentById: (client: ReturnType<typeof localessClient>, version?: 'draft' | 'published') =>
        client.getContentById('content-1', { version }),
      getTranslations: (client: ReturnType<typeof localessClient>, version?: 'draft' | 'published') =>
        client.getTranslations('en', { version }),
    };
    const cases: [clientVersion: 'draft' | undefined, callVersion: 'draft' | 'published' | undefined, draft: boolean][] = [
      [undefined, undefined, false],
      [undefined, 'draft', true],
      ['draft', undefined, true],
      ['draft', 'published', false],
      [undefined, 'published', false],
      ['draft', 'draft', true],
    ];

    for (const [method, call] of Object.entries(calls)) {
      it.each(cases)(`${method}: client %s, call %s → draft %s`, async (clientVersion, callVersion, draft) => {
        (fetch as any).mockImplementation(async () => jsonResponse({}));
        const client = localessClient({ ...baseOptions, version: clientVersion });

        await call(client, callVersion);

        const url = (fetch as any).mock.calls[0][0] as string;
        expect(url.includes('version=draft')).toBe(draft);
        expect(url).not.toContain('version=published');
      });
    }
  });

  // The CDN API explains a 404 in a text `details`: the hint and the box must carry it, not just "Resource not found".
  it('shows a text `details` of the error body in the hint and the error box', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const details =
      'This document has no published version (or does not exist). Publish it, or read version=draft with a preview token. ' +
      'This answer is cached for 10 minutes.';
    (fetch as any).mockResolvedValue(jsonResponse({ details, message: 'Translations not found', status: 'NOT_FOUND' }, 404));
    const client = localessClient({ ...baseOptions, retry: false });

    const error = await client.getTranslations('en').catch(e => e);

    expect(error).toBeInstanceOf(LocalessApiError);
    expect(error.hint).toContain('This document has no published version');
    const box = String(errorSpy.mock.calls[0][1]);
    expect(box).toMatch(/Details\s+: This document has no published version/);
  });

  // A browser bundle (a Public token, client-side) has no `process`: printing the error box read it and threw a
  // ReferenceError in place of the typed error callers check with `instanceof`.
  describe('without a `process` global, as in a browser bundle', () => {
    async function withoutProcess<T>(run: () => Promise<T>): Promise<T> {
      const saved = globalThis.process;
      Reflect.deleteProperty(globalThis, 'process');
      try {
        return await run();
      } finally {
        globalThis.process = saved;
      }
    }

    it('rejects a non-2xx response with LocalessApiError and still logs the box', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockResolvedValue(new Response('Not Found', { status: 404, statusText: 'Not Found' }));
      const client = localessClient({ ...baseOptions, retry: false });

      const error = await withoutProcess(() => client.getContentBySlug('missing').catch(e => e));

      expect(error).toBeInstanceOf(LocalessApiError);
      expect(error.status).toBe(404);
      expect(String(errorSpy.mock.calls[0][1])).toContain('Localess API Error');
      expect(errorSpy.mock.calls[0].join(' ')).not.toContain('\x1b[');
    });

    it('rejects a network failure with LocalessNetworkError', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      (fetch as any).mockRejectedValue(new TypeError('Failed to fetch'));
      const client = localessClient({ ...baseOptions, retry: false });

      const error = await withoutProcess(() => client.getTranslations('en').catch(e => e));

      expect(error).toBeInstanceOf(LocalessNetworkError);
    });
  });

  it('rejects with the typed error even when printing the error box fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {
      throw new Error('console unavailable');
    });
    (fetch as any).mockResolvedValue(new Response('Not Found', { status: 404, statusText: 'Not Found' }));
    const client = localessClient({ ...baseOptions, retry: false });

    const error = await client.getContentById('content-1').catch(e => e);

    expect(error).toBeInstanceOf(LocalessApiError);
  });

  // Debug output lands in server logs, so it must never carry the token, the way error output doesn't.
  it('never logs the token in debug mode, masking it in the options and every URL', async () => {
    const consoleSpies = (['log', 'info', 'debug', 'warn', 'error'] as const).map(method =>
      vi.spyOn(console, method).mockImplementation(() => {})
    );
    (fetch as any).mockImplementation(async () => jsonResponse({}));
    const client = localessClient({ ...baseOptions, debug: true });

    await client.getLinks();
    await client.getContentBySlug('home');
    await client.getContentById('content-1');
    await client.getTranslations('en');

    const logged = consoleSpies.flatMap(spy =>
      spy.mock.calls.flat().map(arg => (typeof arg === 'string' ? arg : String(JSON.stringify(arg))))
    );
    expect(logged.join('\n')).not.toContain(baseOptions.token);
    expect(logged.filter(line => line.includes('token=***'))).toHaveLength(4);
    expect(logged.some(line => line.includes('"token":"***"'))).toBe(true);
  });
});

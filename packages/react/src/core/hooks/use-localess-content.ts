'use client';

import type { Content, ContentData } from '@localess/model';
import { useEffect, useState } from 'react';

import { getLocalessClient, localessSyncOnDocument } from '../client.js';
import { type ContentFetchParams, LocalessApiError } from '../models/index.js';
import { applyLiveEdit } from '../utils/index.js';

/**
 * Options for {@link useLocalessContent}: the fetch parameters of `getContentBySlug`.
 */
export type UseLocalessContentOptions = ContentFetchParams & {};

/**
 * What {@link useLocalessContent} returns, by `status`:
 * - `loading`: the fetch for the current slug and options is in flight.
 * - `ready`: `content` is the document, with the Visual Editor's live edits applied.
 * - `not-found`: Localess has no published document at the slug (a `404`); `error` is the {@link LocalessApiError}.
 * - `error`: the fetch failed for any other reason (an outage, the network, the token); `error` is what the client threw.
 *
 * @template T - The content data shape.
 */
export type UseLocalessContentResult<T extends ContentData = ContentData> =
  | { status: 'loading'; content?: undefined; error?: undefined }
  | { status: 'ready'; content: Content<T>; error?: undefined }
  | { status: 'not-found'; content?: undefined; error: LocalessApiError }
  | { status: 'error'; content?: undefined; error: unknown };

const LOADING: UseLocalessContentResult<never> = { status: 'loading' };

/**
 * React hook that fetches Localess content by slug in the browser and tells loading, a missing page and a failure apart.
 *
 * Fetches with `getLocalessClient().getContentBySlug`, and — when `enableSync` is active and the page is running inside
 * the Visual Editor iframe — applies the document's live `input` and `change` edits without a reload. When the slug or
 * the options change, it returns `loading` until the new document arrives, never the previous one.
 *
 * **Requires `'use client'`** — must be called inside a Client Component, after a client-side `localessInit()`.
 *
 * @template T - The content data shape. Defaults to {@link ContentData}.
 *
 * @param slug - Content slug string, or an array of path segments that will be joined with `/`.
 * @param options - Optional fetch parameters (locale, version, resolveReference, resolveLink, resolveAsset).
 * @returns A {@link UseLocalessContentResult}: switch on its `status`.
 *
 * @example
 * ```tsx
 * import { LocalessDocument, useLocalessContent } from '@localess/react';
 *
 * export function ContentPage({ slug, locale }: { slug: string; locale: string }) {
 *   const result = useLocalessContent<Page>(slug, { locale, resolveLink: true });
 *   switch (result.status) {
 *     case 'loading':
 *       return null;
 *     case 'ready':
 *       return <LocalessDocument document={result.content} />;
 *     case 'not-found':
 *       return <NotFound />;
 *     case 'error':
 *       return <p role="alert">The content could not be loaded.</p>;
 *   }
 * }
 * ```
 */
export const useLocalessContent = <T extends ContentData = ContentData>(
  slug: string | string[],
  options: UseLocalessContentOptions = {}
): UseLocalessContentResult<T> => {
  const client = getLocalessClient();
  const normalizedSlug = Array.isArray(slug) ? slug.join('/') : slug;
  // `options` is compared by value (JSON) instead of by reference: callers that pass an inline object literal (the
  // common case) would otherwise get a new reference on every render, and an endless fetch loop.
  const key = `${normalizedSlug}\u0000${JSON.stringify(options)}`;
  const [state, setState] = useState<{ key: string; client: typeof client; result: UseLocalessContentResult<T> }>({
    key,
    client,
    result: LOADING,
  });

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    client.getContentBySlug<T>(normalizedSlug, options).then(
      content => {
        // The effect may have been cleaned up while the fetch was in flight, e.g. the slug changed and this response
        // arrived after the newer one.
        if (cancelled) return;
        setState({ key, client, result: { status: 'ready', content } });
        let edited = content;
        unsubscribe = localessSyncOnDocument<T>(content.id, (_data, event) => {
          edited = applyLiveEdit(edited, event);
          setState({ key, client, result: { status: 'ready', content: edited } });
        });
      },
      (error: unknown) => {
        if (cancelled) return;
        const result: UseLocalessContentResult<T> =
          error instanceof LocalessApiError && error.status === 404 ? { status: 'not-found', error } : { status: 'error', error };
        setState({ key, client, result });
      }
    );
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [key, client]);

  return state.key === key && state.client === client ? state.result : LOADING;
};

'use client';

import type { Content, ContentData } from '@localess/model';
import { useEffect } from 'react';

import { ContentFetchParams } from '../models/index.js';
import { useLocalessContent } from './use-localess-content.js';

/**
 * Options for {@link useLocaless}.
 * Extends {@link ContentFetchParams} with any future hook-specific settings.
 */
export type UseLocalessOptions = ContentFetchParams & {};

/**
 * React hook for fetching Localess content by slug inside a Client Component.
 *
 * Fetches content on mount using `getLocalessClient().getContentBySlug`, stores it in local state,
 * and — when `enableSync` is active and the page is running inside the Visual Editor iframe —
 * automatically subscribes to `input` and `change` events so content updates live without a reload.
 * When the slug or the options change, it returns `undefined` until the new document arrives, never the previous one.
 *
 * **Requires `'use client'`** — must be called inside a Client Component.
 *
 * **Recommended pattern:** fetch data server-side and pass it as `initialContent`, then use the
 * hook result with `?? initialContent` to avoid a loading flash:
 * ```tsx
 * const content = useLocaless('home', { locale }) ?? initialContent;
 * ```
 *
 * @template T - The content data shape. Defaults to {@link ContentData}.
 *
 * @param slug - Content slug string, or an array of path segments that will be joined with `/`.
 * @param options - Optional fetch parameters (locale, version, resolveReference, resolveLink).
 * @returns The fetched {@link Content}<T> object, or `undefined` while the fetch for the current slug and options is in
 * flight, or if it failed (the error is logged to the console). To tell those apart, use {@link useLocalessContent}.
 *
 * @example Basic usage
 * ```tsx
 * 'use client';
 * import { useLocaless } from '@localess/react/rsc';
 *
 * export function PageClient({ initialContent, locale }) {
 *   const content = useLocaless('home', { locale }) ?? initialContent;
 *   return <LocalessComponent data={content.data} links={content.links} />;
 * }
 * ```
 *
 * @example Array slug (joined as 'blog/my-post')
 * ```tsx
 * const content = useLocaless(['blog', 'my-post'], { locale: 'en' });
 * ```
 */
export const useLocaless = <T extends ContentData = ContentData>(
  slug: string | string[],
  options: UseLocalessOptions = {}
): Content<T> | undefined => {
  const result = useLocalessContent<T>(slug, options);
  const { error } = result;

  useEffect(() => {
    if (error !== undefined) console.error('[Localess] useLocaless failed to fetch content : ', error);
  }, [error]);

  return result.content;
};

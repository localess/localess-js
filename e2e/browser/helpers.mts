import { type Page, test } from '@playwright/test';

import { ANY_PREVIEW_TOKEN } from '../mock-server/fixtures/space.mts';
import { type Playground, PLAYGROUNDS } from '../playgrounds.mts';

/** The mock Localess deployment, as the playgrounds name it in their `origin`. */
export const MOCK_ORIGIN = 'http://127.0.0.1:4400';
/** The mock Localess API, as the playgrounds call it. */
export const MOCK_API = `${MOCK_ORIGIN}/api/`;

/** The mock's copy of the Visual Editor sync script. */
export const SYNC_SCRIPT = `${MOCK_ORIGIN}/scripts/sync-v1.js`;
/** The mock's stand-in for the Visual Editor's page: it shows the site at `?src=` in an iframe and answers its handshake. */
export const EDITOR_PAGE = `${MOCK_ORIGIN}/__e2e/editor`;

/**
 * What a page and its frames did in the browser: their reads from the Localess API (assets aside), their loads of the sync
 * script, their errors, and any request carrying a Preview token, the fixture's or another.
 */
export type Watched = { reads: string[]; syncLoads: string[]; errors: string[]; leaks: string[] };

/** Starts recording what {@link Watched} holds for `page`. */
export function watch(page: Page): Watched {
  const watched: Watched = { reads: [], syncLoads: [], errors: [], leaks: [] };
  page.on('request', request => {
    const url = request.url();
    const headers = JSON.stringify(request.headers());
    if (ANY_PREVIEW_TOKEN.test(url) || ANY_PREVIEW_TOKEN.test(headers)) watched.leaks.push(url);
    if (url.startsWith(MOCK_API) && !url.includes('/assets/')) watched.reads.push(url.replace(/token=[^&]+/, 'token=***'));
    if (url.startsWith(SYNC_SCRIPT)) watched.syncLoads.push(url);
  });
  page.on('console', message => {
    if (message.type() === 'error') watched.errors.push(message.text());
  });
  page.on('pageerror', error => watched.errors.push(error.message));
  return watched;
}

/** Waits until the page has no request in flight. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
}

/** Marks the loaded page, so {@link stillLoaded} can tell a navigation inside the app from a full page load. */
export async function markLoaded(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { e2eLoaded: boolean }).e2eLoaded = true;
  });
}

/** Whether the page {@link markLoaded} marked is still the one loaded. */
export function stillLoaded(page: Page): Promise<boolean> {
  return page.evaluate(() => (window as unknown as { e2eLoaded?: boolean }).e2eLoaded === true);
}

/** A fixture document's published data in `locale`, or in `en` when it has none there, as the mock answers it. */
export function published<T>(document: { published?: Record<string, unknown> }, locale: string): T {
  return (document.published?.[locale] ?? document.published?.en) as T;
}

/** What the project of a playground's preview deployment adds to the playground's name. */
export const PREVIEW_PROJECT_SUFFIX = '-preview';

/** The playground the running test's project serves. */
export function currentPlayground(): Playground {
  const name = test.info().project.name.replace(new RegExp(`${PREVIEW_PROJECT_SUFFIX}$`), '');
  const playground = PLAYGROUNDS.find(candidate => candidate.name === name);
  if (!playground) throw new Error(`No playground for the project ${test.info().project.name}`);
  return playground;
}

/** The HTML of the rich text `element` shows, without Angular's `<ll-rich-text>` host. Runs in the page. */
export function richTextOf(element: Element): string {
  return (element.querySelector('ll-rich-text') ?? element).innerHTML.trim();
}

import { SPACE_DEFAULT_LOCALE } from './utils/locales';

/**
 * Svelte has no router of its own, and an app whose pages are all read by slug needs little of one: the path the address bar
 * shows, and links that change it without loading the page again. Replace this file with a router if you need more.
 */
export const route = $state({ path: currentPath() });

function currentPath(): string {
  // Every page is under a locale: `/` goes to the space's default one.
  if (location.pathname === '/') history.replaceState(null, '', `/${SPACE_DEFAULT_LOCALE}`);
  try {
    return decodeURIComponent(location.pathname);
  } catch {
    return location.pathname; // Not valid percent-encoding: no page is there.
  }
}

/** Shows the page of the address bar, which the back and forward buttons changed: for `popstate`. */
export function syncRoute(): void {
  route.path = currentPath();
}

/**
 * Opens a link to a page of this site without loading it in full: for `click` on the document, so links in a rich text work
 * too. Anything else stays with the browser: another site, a new tab, a download, an anchor of the page, a click handled already.
 */
export function followLink(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link?.href || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin) return;
  if (url.pathname === location.pathname && url.search === location.search && link.href.includes('#')) return;
  event.preventDefault();
  history.pushState(null, '', url);
  syncRoute();
  scrollTo(0, 0);
}

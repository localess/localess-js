/**
 * A content link's href under the page's locale: `/de/targets/alpha` for `findLink`'s `/targets/alpha`. `#`, a URL link and
 * an empty link stay as they are.
 */
export function localeHref(href: string, link: { type: string } | undefined, locale: string | undefined): string {
  return link?.type === 'content' && locale && href.startsWith('/') ? `/${locale}${href}` : href;
}

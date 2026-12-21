import { LOCALES } from './locales';

/**
 * Splits a URL path into its locale, the first segment, and the content slug, the rest (`'home'` when empty). `locale` is
 * `undefined` when the path does not start with one of {@link LOCALES}: no page is there.
 */
export function resolveLocaleAndSlug(pathParam?: string): { locale?: string; slug: string } {
  const segments = pathParam ? pathParam.split('/').filter(Boolean) : [];
  const isLocale = segments[0] !== undefined && LOCALES.some(l => l.id === segments[0]);
  const locale = isLocale ? segments[0] : undefined;
  const slugSegments = isLocale ? segments.slice(1) : segments;
  return { locale, slug: slugSegments.length > 0 ? slugSegments.join('/') : 'home' };
}

/**
 * A content link's href under the page's locale: `/de/targets/alpha` for `findLink`'s `/targets/alpha`. `#`, a URL link and
 * an empty link stay as they are.
 */
export function localeHref(href: string, link: { type: string } | undefined, locale: string | undefined): string {
  return link?.type === 'content' && locale && href.startsWith('/') ? `/${locale}${href}` : href;
}

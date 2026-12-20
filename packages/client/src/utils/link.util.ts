import type { ContentLink, Links } from '@localess/model';

/** A URL scheme that runs script when followed; browsers ignore whitespace and control characters in it. */
const SCRIPT_URL = /^(javascript|data|vbscript):/i;
// eslint-disable-next-line no-control-regex
const IGNORED_IN_SCHEME = /[\u0000-\u0020\u007f]/g;

/**
 * Resolves a {@link ContentLink} to an href.
 *
 * @param links - The `links` map a content fetch returns: document ids to their `fullSlug`.
 * @param link - The link a `link` field holds.
 * @returns For `type: 'content'`, `'/'` and the linked document's `fullSlug`, or `'/not-found'` when `links` does not
 *   hold it. For `type: 'url'`, the URL as the editor typed it, or `'#'` when it would run script
 *   (`javascript:`, `data:`, `vbscript:`) or is missing.
 */
export function findLink(links: Links | undefined, link: ContentLink): string {
  switch (link.type) {
    case 'content': {
      if (links) {
        const path = links[link.uri];
        if (path) {
          return '/' + path.fullSlug;
        } else {
          return '/not-found';
        }
      }
      return '/not-found';
    }
    case 'url':
      if (typeof link.uri !== 'string' || SCRIPT_URL.test(link.uri.replace(IGNORED_IN_SCHEME, ''))) return '#';
      return link.uri;
    default:
      return 'no-type';
  }
}

import type { ContentLink } from './content-link.js';
import type { Links } from './links.js';

/** A URL scheme that runs script when followed; browsers ignore whitespace and control characters in it. */
const SCRIPT_URL = /^(javascript|data|vbscript):/i;
// eslint-disable-next-line no-control-regex
const IGNORED_IN_SCHEME = /[\u0000-\u0020\u007f]/g;

/**
 * Resolves a {@link ContentLink} to an href.
 *
 * @param links - The `links` map a content fetch returns: document ids to their `fullSlug`.
 * @param link - The link a `link` field holds; `undefined` for an empty optional field.
 * @returns For `type: 'content'`, `'/'` and the linked document's `fullSlug`, or `'/not-found'` when `links` does not
 *   hold it. For `type: 'url'`, the URL as the editor typed it, or `'#'` when it would run script (`javascript:`,
 *   `data:`, `vbscript:`). `'#'` for an empty field, whether `undefined` or a link with no `uri` (the editor stores an
 *   empty link field as `{ kind: 'link', type, target, uri: null }`), and for a link type this version does not know.
 */
export function findLink(links: Links | undefined, link: ContentLink | undefined): string {
  if (!link) return '#';
  switch (link.type) {
    case 'content': {
      if (typeof link.uri !== 'string' || link.uri === '') return '#';
      const path = links && Object.hasOwn(links, link.uri) ? links[link.uri] : undefined;
      return path ? '/' + path.fullSlug : '/not-found';
    }
    case 'url':
      if (typeof link.uri !== 'string' || SCRIPT_URL.test(link.uri.replace(IGNORED_IN_SCHEME, ''))) return '#';
      return link.uri;
    default:
      return '#';
  }
}

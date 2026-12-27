import { sanitizeUrl } from './escape.js';
import type { LocalessRichTextMark } from './model.js';

/** The entries of a text node's `marks` to render: no entry that is not a mark, and no `link` without a usable `href`. */
export function usableMarks(marks: unknown): LocalessRichTextMark[] {
  return Array.isArray(marks) ? marks.filter(isUsable) : [];
}

function isUsable(value: unknown): value is LocalessRichTextMark {
  if (typeof value !== 'object' || value === null) return false;
  const { type, attrs } = value as { type?: unknown; attrs?: { href?: unknown } | null };
  if (typeof type !== 'string') return false;
  return type !== 'link' || sanitizeUrl(String(attrs?.href ?? '')) !== '';
}

import type { LocalessRichTextDocument } from '../model.js';
import { emptyDocument } from '../parse-common.js';
import { parseBlocks } from './block.js';

/**
 * Parses a Markdown string into a Localess rich text document.
 *
 * A documented **subset** of CommonMark and GitHub's tables, not all of either.
 *
 * | Supported | Not supported |
 * |---|---|
 * | ATX (`# x`) and setext headings | raw HTML other than `<u>` and `<br>` |
 * | paragraphs, with line breaks | footnotes |
 * | bullet and ordered lists (incl. nesting and `start`) | reference links, autolinks |
 * | fenced and indented code blocks | task lists |
 * | blockquotes (incl. nesting and lazy continuation) | link titles |
 * | thematic breaks (`---`, `***`, `___`) | |
 * | pipe tables, with alignment | |
 * | `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `<u>underline</u>` | |
 * | `[text](href)`, `![alt](src "title")` | |
 *
 * Syntax with no model equivalent is kept as literal text rather than dropped,
 * so there is nothing to report as unsupported.
 *
 * The document can be rendered, or stored in a rich text field.
 *
 * Link hrefs and image sources pass through the same allowlist the renderer applies.
 *
 * Never throws.
 *
 * @example
 * ```ts
 * const { doc } = parseMarkdownToRichText('# Title\n\nSome **bold** text.');
 * ```
 */
export function parseMarkdownToRichText(markdown: string | null | undefined): { doc: LocalessRichTextDocument } {
  if (typeof markdown !== 'string' || markdown.trim() === '') return { doc: emptyDocument() };
  return { doc: { type: 'doc', content: parseBlocks(markdown) } };
}

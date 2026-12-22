import { emptyDocument, type RichTextParseOptions, type RichTextParseResult, UnsupportedTracker } from '../parse-common.js';
import { parseBlocks } from './block.js';

export type {
  RichTextParseOptions,
  RichTextParseResult,
  RichTextParseTarget,
  RichTextUnsupportedPolicy,
  RichTextUnsupportedReport,
} from '../parse-common.js';
export { RichTextParseError } from '../parse-common.js';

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
 * Inline syntax with no model equivalent is kept as literal text rather than
 * dropped.
 *
 * The document is to render. To store it in a rich text field, whose editor has
 * no tables, images or line breaks, pass `target: 'field'`: a table goes through
 * {@link RichTextParseOptions.unsupported} and is listed in the result, an image
 * stays literal text, and a line break becomes a space.
 *
 * Link hrefs and image sources pass through the same allowlist the renderer applies.
 *
 * Never throws — except under `unsupported: 'throw'`.
 *
 * @example
 * ```ts
 * const { doc, unsupported } = parseMarkdownToRichText('# Title\n\nSome **bold** text.');
 * ```
 */
export function parseMarkdownToRichText(markdown: string | null | undefined, options: RichTextParseOptions = {}): RichTextParseResult {
  const tracker = new UnsupportedTracker(options, 'display');
  if (typeof markdown !== 'string' || markdown.trim() === '') {
    return { doc: emptyDocument(), unsupported: [] };
  }

  const nodes = parseBlocks(markdown, tracker);
  return { doc: { type: 'doc', content: nodes }, unsupported: tracker.report() };
}

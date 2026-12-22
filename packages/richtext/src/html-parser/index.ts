import { emptyDocument, type RichTextParseOptions, type RichTextParseResult, UnsupportedTracker } from '../parse-common.js';
import { tokensToNodes } from './to-model.js';
import { tokenizeHtml } from './tokenizer.js';

export type {
  RichTextParseOptions,
  RichTextParseResult,
  RichTextParseTarget,
  RichTextUnsupportedPolicy,
  RichTextUnsupportedReport,
} from '../parse-common.js';
export { RichTextParseError } from '../parse-common.js';

/**
 * Parses an HTML string into a Localess rich text document.
 *
 * The inverse of `renderRichTextToHtml`, and deliberately a **subset** parser:
 * it understands the tags the Localess model can represent and routes
 * everything else through {@link RichTextParseOptions.unsupported}. It is not
 * HTML5-conformant and does not attempt full error recovery — the trade is
 * identical behaviour across browsers, Node, and edge runtimes with no
 * dependency.
 *
 * Supported: `p`, `h1`–`h6`, `ul`, `ol` (with `start`), `li`, `pre`/`code`
 * blocks (with `language-*`), and the marks `strong`/`b`, `em`/`i`,
 * `s`/`strike`/`del`, `u`, `code`, `a`. Structural wrappers such as `div` and
 * `span` are transparent; `script` and `style` are always dropped.
 *
 * The document is for a rich text field, whose editor has no tables, images or
 * line breaks, so `table` and `img` are unsupported and `br` becomes a space.
 * To render it instead, `target: 'display'` converts them.
 *
 * Link hrefs and image sources pass through the same allowlist the renderer applies, so
 * `javascript:` and `data:` become `""`.
 *
 * Never throws for malformed input — except under `unsupported: 'throw'`.
 *
 * @example
 * ```ts
 * const { doc, unsupported } = parseHtmlToRichText('<p>Hello <strong>world</strong></p>');
 * ```
 */
export function parseHtmlToRichText(html: string | null | undefined, options: RichTextParseOptions = {}): RichTextParseResult {
  const tracker = new UnsupportedTracker(options, 'field');
  if (typeof html !== 'string' || html === '') {
    return { doc: emptyDocument(), unsupported: [] };
  }

  const nodes = tokensToNodes(tokenizeHtml(html), tracker);
  return { doc: { type: 'doc', content: nodes }, unsupported: tracker.report() };
}

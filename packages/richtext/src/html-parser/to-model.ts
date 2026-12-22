import { sanitizeUrl } from '../escape.js';
import { isInlineNode } from '../inline-nodes.js';
import type { LocalessRichTextMark, LocalessRichTextNode, LocalessRichTextTableCellAttrs } from '../model.js';
import { type UnsupportedTracker } from '../parse-common.js';
import { type HtmlToken } from './tokenizer.js';

/** Tag → mark, the inverse of `MARK_RENDER_MAP`. `b`/`i`/`del`/`s` are accepted as aliases. */
const MARK_TAGS: Record<string, LocalessRichTextMark['type']> = {
  strong: 'bold',
  b: 'bold',
  em: 'italic',
  i: 'italic',
  s: 'strike',
  strike: 'strike',
  del: 'strike',
  u: 'underline',
  code: 'code',
  a: 'link',
};

const HEADING_TAGS: Record<string, 1 | 2 | 3 | 4 | 5 | 6> = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 };

/** Block tags the model represents directly. */
const BLOCK_TAGS = new Set(['p', 'ul', 'ol', 'li', 'pre', 'blockquote', ...Object.keys(HEADING_TAGS)]);

/** Nodes whose content is inline only — a `horizontalRule` cannot live inside them. */
const INLINE_CONTAINERS = new Set<LocalessRichTextNode['type']>(['paragraph', 'heading', 'codeBlock']);

/** Nodes that hold blocks, so bare text inside them is wrapped in a paragraph. */
const BLOCK_CONTAINERS = new Set<LocalessRichTextNode['type']>(['listItem', 'blockquote', 'tableHeader', 'tableCell']);

/** The parts of a table the model represents. */
const TABLE_TAGS: Record<string, LocalessRichTextNode['type']> = {
  table: 'table',
  tr: 'tableRow',
  th: 'tableHeader',
  td: 'tableCell',
};

/** Tags that carry no meaning of their own — their children are simply kept. */
const TRANSPARENT_TAGS = new Set(['html', 'body', 'head', 'div', 'section', 'article', 'main', 'span', 'font', 'tbody', 'thead', 'tfoot']);

/**
 * Tags whose content a browser lays out as a block of its own. When one is unwrapped outside an
 * inline-only node, its loose text becomes a paragraph of its own, so `<div>a</div><div>b</div>`
 * gives two paragraphs, not `ab`.
 */
const BLOCK_LEVEL_TAGS = new Set([
  'html',
  'body',
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'nav',
  'aside',
  'address',
  'figure',
  'figcaption',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'dl',
  'dt',
  'dd',
  'form',
  'fieldset',
  'details',
  'summary',
]);

/** Tags dropped entirely, content and all, regardless of policy. */
const DROPPED_TAGS = new Set(['script', 'style', 'title', 'meta', 'link', 'base', 'noscript']);

interface Frame {
  /** Tag that opened this frame, or `''` for the root. */
  tag: string;
  /** Node being built, or `null` for a transparent/unwrapped frame. */
  node: LocalessRichTextNode | null;
  /** Where children accumulate. */
  children: LocalessRichTextNode[];
  /** Marks active for text inside this frame. */
  marks: LocalessRichTextMark[];
  /** Set when the frame is inside `<pre>`, where whitespace is significant. */
  preformatted: boolean;
}

function linkMark(attrs: Record<string, string>): LocalessRichTextMark {
  return {
    type: 'link',
    attrs: {
      // The same allowlist the renderer applies on the way out. Parsing
      // untrusted HTML is the more security-sensitive direction.
      href: sanitizeUrl(attrs.href ?? ''),
      target: attrs.target ?? null,
      rel: attrs.rel ?? null,
      class: attrs.class ?? null,
    },
  };
}

function tableCellAttrs(attrs: Record<string, string>): LocalessRichTextTableCellAttrs {
  const align = /(?:^|;)\s*text-align\s*:\s*(left|center|right)\b/i.exec(attrs.style ?? '')?.[1] ?? attrs.align;
  const colspan = Number.parseInt(attrs.colspan ?? '', 10);
  const rowspan = Number.parseInt(attrs.rowspan ?? '', 10);
  return {
    ...(/^(?:left|center|right)$/i.test(align ?? '') ? { align: align.toLowerCase() as 'left' | 'center' | 'right' } : {}),
    ...(colspan > 1 ? { colspan } : {}),
    ...(rowspan > 1 ? { rowspan } : {}),
  };
}

function codeBlockLanguage(attrs: Record<string, string>): string | null {
  const className = attrs.class ?? '';
  const match = /(?:^|\s)language-([^\s]+)/.exec(className);
  return match ? match[1] : null;
}

function cellNode(type: 'tableHeader' | 'tableCell', attrs: Record<string, string>): LocalessRichTextNode {
  const cellAttrs = tableCellAttrs(attrs);
  return { type, ...(Object.keys(cellAttrs).length > 0 ? { attrs: cellAttrs } : {}) };
}

/** Collapses HTML whitespace the way a browser would for non-preformatted text. */
function collapseWhitespace(text: string): string {
  return text.replace(/[\t\n\r ]+/g, ' ');
}

function isLayout(node: LocalessRichTextNode): boolean {
  return node.type === 'hardBreak' || (node.type === 'text' && node.text.trim() === '');
}

/**
 * Wraps each run of adjacent inline nodes in a paragraph, for a node that holds blocks. Whitespace and
 * line breaks at either end of a run are layout, not content: they are trimmed, and a run of nothing else
 * goes.
 */
function wrapTextRuns(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  const out: LocalessRichTextNode[] = [];
  let run: LocalessRichTextNode[] = [];
  const flush = () => {
    let start = 0;
    let end = run.length;
    while (start < end && isLayout(run[start])) start++;
    while (end > start && isLayout(run[end - 1])) end--;
    if (end > start) {
      const content = run.slice(start, end).map(node => ({ ...node }));
      const [first, last] = [content[0], content[content.length - 1]];
      if (first.type === 'text') first.text = first.text.trimStart();
      if (last.type === 'text') last.text = last.text.trimEnd();
      out.push({ type: 'paragraph', content });
    }
    run = [];
  };
  for (const node of nodes) {
    if (isInlineNode(node)) run.push(node);
    else {
      flush();
      out.push(node);
    }
  }
  flush();
  return out;
}

/**
 * Folds a token stream into model nodes.
 *
 * Text is only kept where the model can hold it — inside a block node. Loose
 * text where blocks belong (the top level, a list item, a blockquote) is
 * wrapped in a paragraph, matching what the editor would produce.
 */
export function tokensToNodes(tokens: HtmlToken[], tracker: UnsupportedTracker): LocalessRichTextNode[] {
  const root: Frame = { tag: '', node: null, children: [], marks: [], preformatted: false };
  const stack: Frame[] = [root];
  const top = () => stack[stack.length - 1];

  /** Blocks skipped wholesale; text inside them is discarded. */
  let skipDepth = 0;
  let skipTag = '';

  const appendInline = (node: LocalessRichTextNode) => {
    const frame = top();
    frame.children.push(frame.marks.length ? ({ ...node, marks: [...frame.marks] } as LocalessRichTextNode) : node);
  };

  const inInlineContainer = () => stack.some(frame => frame.node && INLINE_CONTAINERS.has(frame.node.type));

  const closeFrame = () => {
    const frame = stack.pop()!;
    const parent = top();
    if (frame.node) {
      if (frame.children.length) (frame.node as any).content = frame.children;
      parent.children.push(frame.node);
    } else if (BLOCK_LEVEL_TAGS.has(frame.tag) && !inInlineContainer()) {
      parent.children.push(...wrapTextRuns(frame.children));
    } else {
      parent.children.push(...frame.children);
    }
  };

  for (const token of tokens) {
    if (skipDepth > 0) {
      if (token.kind === 'open' && token.name === skipTag && !token.selfClosing) skipDepth++;
      else if (token.kind === 'close' && token.name === skipTag) skipDepth--;
      continue;
    }

    if (token.kind === 'text') {
      const frame = top();
      const last = frame.children[frame.children.length - 1];
      let text = frame.preformatted ? token.text : collapseWhitespace(token.text);
      // Whitespace at the start of a node, after a block or after a line break is layout, not content.
      if (!frame.preformatted && text.trim() === '' && last?.type !== 'text' && last?.type !== 'image') continue;
      if (last?.type === 'hardBreak') text = text.trimStart();
      if (text !== '') appendInline({ type: 'text', text });
      continue;
    }

    if (token.kind === 'close') {
      const depth = stack.findIndex(frame => frame.tag === token.name);
      if (depth <= 0) continue; // Stray close tag.
      while (stack.length > depth) closeFrame();
      continue;
    }

    const { name, attrs, selfClosing } = token;

    if (DROPPED_TAGS.has(name)) {
      if (!selfClosing) {
        skipDepth = 1;
        skipTag = name;
      }
      continue;
    }

    if (name === 'br') {
      appendInline(!top().preformatted ? { type: 'hardBreak' } : { type: 'text', text: ' ' });
      continue;
    }

    if (name === 'img') {
      appendInline({ type: 'image', attrs: { src: sanitizeUrl(attrs.src ?? ''), alt: attrs.alt ?? null, title: attrs.title || null } });
      continue;
    }

    if (name === 'hr') {
      // Browsers close an open `<p>` at `<hr>`; inside other inline-only blocks it has nowhere to go.
      if (top().tag === 'p') closeFrame();
      if (inInlineContainer()) continue;
      top().children.push({ type: 'horizontalRule' });
      continue;
    }

    const markType = MARK_TAGS[name];
    if (markType) {
      const frame = top();
      // The renderer emits `codeBlock` as `<pre><code class="language-x">`, so a
      // `<code>` directly inside `<pre>` is that wrapper — it carries the
      // language, and must not become a `code` mark.
      if (name === 'code' && frame.tag === 'pre' && frame.node?.type === 'codeBlock') {
        const language = codeBlockLanguage(attrs);
        if (language) (frame.node as any).attrs = { language };
        if (selfClosing) continue;
        stack.push({ tag: name, node: null, children: [], marks: [...frame.marks], preformatted: true });
        continue;
      }
      const mark: LocalessRichTextMark = markType === 'link' ? linkMark(attrs) : ({ type: markType } as LocalessRichTextMark);
      if (selfClosing) continue;
      stack.push({ tag: name, node: null, children: [], marks: [...frame.marks, mark], preformatted: frame.preformatted });
      continue;
    }

    // They hold column widths, which the model has no place for.
    if (name === 'colgroup' || name === 'col') continue;

    if (TRANSPARENT_TAGS.has(name)) {
      if (selfClosing) continue;
      const frame = top();
      stack.push({ tag: name, node: null, children: [], marks: [...frame.marks], preformatted: frame.preformatted });
      continue;
    }

    if (BLOCK_TAGS.has(name)) {
      const frame = top();
      let node: LocalessRichTextNode;
      let preformatted = frame.preformatted;

      if (name === 'p') node = { type: 'paragraph' };
      else if (name in HEADING_TAGS) node = { type: 'heading', attrs: { level: HEADING_TAGS[name] } };
      else if (name === 'ul') node = { type: 'bulletList' };
      else if (name === 'ol') {
        const start = Number.parseInt(attrs.start ?? '', 10);
        node = Number.isFinite(start) && start !== 1 ? { type: 'orderedList', attrs: { start } } : { type: 'orderedList' };
      } else if (name === 'li') node = { type: 'listItem' };
      else if (name === 'blockquote') node = { type: 'blockquote' };
      else {
        node = { type: 'codeBlock' };
        preformatted = true;
      }

      if (selfClosing) {
        frame.children.push(node);
        continue;
      }
      stack.push({ tag: name, node, children: [], marks: [...frame.marks], preformatted });
      continue;
    }

    const tableType = TABLE_TAGS[name];
    if (tableType) {
      if (selfClosing) continue;
      // Browsers close an open `<p>` at `<table>`, and ignore a row or a cell outside a table.
      if (name === 'table' && top().tag === 'p') closeFrame();
      const parent = stack.findLast(frame => frame.node)?.node?.type;
      const inTable = parent === 'table' || parent === 'tableRow';
      const fits = name === 'table' ? !inInlineContainer() && !inTable : inTable;
      const node = tableType === 'tableHeader' || tableType === 'tableCell' ? cellNode(tableType, attrs) : { type: tableType };
      const frame = top();
      stack.push({
        tag: name,
        node: fits ? (node as LocalessRichTextNode) : null,
        children: [],
        marks: [...frame.marks],
        preformatted: frame.preformatted,
      });
      continue;
    }

    // Anything else has no representation — apply the configured policy.
    const action = tracker.record(name);
    if (selfClosing) continue;
    if (action === 'skip') {
      skipDepth = 1;
      skipTag = name;
      continue;
    }
    const frame = top();
    stack.push({ tag: name, node: null, children: [], marks: [...frame.marks], preformatted: frame.preformatted });
  }

  while (stack.length > 1) closeFrame();
  return wrapTextRuns(finalize(root.children));
}

/**
 * Post-pass matching the model's shape rules:
 * `<pre>` wraps a `<code>` in the renderer, so the parser lifts that `code`
 * mark back onto the `codeBlock`'s `language`, list items, blockquotes and table
 * cells always hold blocks rather than bare text, and a table holds rows of cells.
 */
function finalize(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  return nodes.flatMap((node): LocalessRichTextNode | LocalessRichTextNode[] => {
    if (isInlineNode(node)) return node;
    const content = (node as any).content as LocalessRichTextNode[] | undefined;
    if (!content) return node.type === 'table' ? [] : filledCell(node);

    if (node.type === 'codeBlock') {
      // A code block holds one plain text run; marks inside it are meaningless.
      const text = flattenText(content);
      const next: LocalessRichTextNode = {
        type: 'codeBlock',
        ...((node as any).attrs ? { attrs: (node as any).attrs } : {}),
      } as LocalessRichTextNode;
      if (text !== '') (next as any).content = [{ type: 'text', text }];
      return next;
    }

    const finalized = finalize(content);
    if (BLOCK_CONTAINERS.has(node.type) && finalized.some(isInlineNode)) {
      // A bare `<li>text</li>` or `<blockquote>text</blockquote>` gets its text wrapped in a paragraph.
      return filledCell({ ...(node as any), content: wrapTextRuns(finalized) });
    }

    if (node.type === 'table') return tableNodes(finalized);

    return filledCell({ ...(node as any), content: finalized });
  });
}

/** A cell without content holds an empty paragraph, as in the editor, which has no cell without a block. */
function filledCell(node: LocalessRichTextNode): LocalessRichTextNode {
  return isCell(node) && !(node as any).content?.length ? ({ ...node, content: [{ type: 'paragraph' }] } as LocalessRichTextNode) : node;
}

/** A table with only rows in it, after what else its element held, such as a caption: browsers put it before the table too. */
function tableNodes(content: LocalessRichTextNode[]): LocalessRichTextNode[] {
  const rows: LocalessRichTextNode[] = [];
  const outside: LocalessRichTextNode[] = [];
  /** Cells without a row share one. */
  const looseCells: LocalessRichTextNode[] = [];
  for (const node of content) {
    if (node.type === 'tableRow') {
      const cells = (node.content ?? []).filter(isCell);
      outside.push(...(node.content ?? []).filter(child => !isCell(child)));
      if (cells.length > 0) rows.push({ type: 'tableRow', content: cells });
    } else if (isCell(node)) {
      if (looseCells.length === 0) rows.push({ type: 'tableRow', content: looseCells });
      looseCells.push(node);
    } else {
      outside.push(node);
    }
  }
  return [...wrapTextRuns(outside), ...(rows.length > 0 ? [{ type: 'table' as const, content: rows }] : [])];
}

function isCell(node: LocalessRichTextNode): boolean {
  return node.type === 'tableHeader' || node.type === 'tableCell';
}

function flattenText(nodes: LocalessRichTextNode[]): string {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text') out += node.text;
    else out += flattenText(((node as any).content ?? []) as LocalessRichTextNode[]);
  }
  return out;
}

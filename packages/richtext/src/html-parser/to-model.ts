import { addMark, withRequiredBlocks } from '../editor-shape.js';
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

  /** The innermost part of a table that is open, or `''`. */
  const openTablePart = () => stack.findLast(({ node }) => node && Object.values(TABLE_TAGS).includes(node.type))?.node?.type ?? '';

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
      const depth = stack.findLastIndex(frame => frame.tag === token.name);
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
      stack.push({ tag: name, node: null, children: [], marks: addMark(frame.marks, mark), preformatted: frame.preformatted });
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
      // The end tags of rows and cells are optional: a cell ends the one before it, a row that one's row.
      const ended = name === 'tr' ? ['tableRow', 'tableHeader', 'tableCell'] : name === 'table' ? [] : ['tableHeader', 'tableCell'];
      while (ended.includes(openTablePart())) closeFrame();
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
  return toBlocks(finalize(root.children));
}

/**
 * Post-pass that gives every node the content the editor has for it. HTML nests where the model cannot, on purpose
 * or because an end tag is left out (`<li>a<li>b`), so a node may become several.
 */
function finalize(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  return nodes.flatMap((node): LocalessRichTextNode | LocalessRichTextNode[] => {
    if (isInlineNode(node) || node.type === 'horizontalRule') return node;
    const content = ((node as any).content ?? []) as LocalessRichTextNode[];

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
    switch (node.type) {
      case 'paragraph':
        // Browsers end a paragraph at a block.
        return finalized.every(isInlineNode) ? withContent(node, finalized) : toBlocks(finalized);
      case 'heading':
        return withContent(node, toInline(finalized));
      case 'bulletList':
      case 'orderedList': {
        const items = toListItems(finalized);
        return items.length > 0 ? withContent(node, items) : [];
      }
      case 'listItem':
        // Items inside the item are its siblings: the end tag of a list item is optional.
        return content.length > 0 ? toListItems(finalized) : withRequiredBlocks(node);
      case 'table':
        return tableNodes(finalized);
      case 'tableRow':
        return withContent(node, finalized);
      default:
        return withRequiredBlocks(withContent(node, toBlocks(finalized)));
    }
  });
}

function withContent(node: LocalessRichTextNode, content: LocalessRichTextNode[]): LocalessRichTextNode {
  const { content: _, ...rest } = node as { content?: unknown };
  return { ...rest, ...(content.length > 0 ? { content } : {}) } as LocalessRichTextNode;
}

/** Nodes as a document, a quote or a cell holds them: text in paragraphs, and list items without a list in one. */
function toBlocks(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  const out: LocalessRichTextNode[] = [];
  let items: LocalessRichTextNode[] | undefined;
  for (const node of wrapTextRuns(nodes)) {
    if (node.type !== 'listItem') {
      items = undefined;
      out.push(node);
    } else if (items) {
      items.push(node);
    } else {
      items = [node];
      out.push({ type: 'bulletList', content: items });
    }
  }
  return out;
}

/**
 * Nodes as a list holds them. What is not in an item gets one, but for a list, which belongs to the item before it:
 * `<ul><li>a</li><ul>…</ul></ul>` is how word processors nest lists.
 */
function toListItems(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  const items: LocalessRichTextNode[][] = [];
  let loose = false;
  for (const node of wrapTextRuns(nodes)) {
    const isList = node.type === 'bulletList' || node.type === 'orderedList';
    if (node.type === 'listItem') items.push([...(node.content ?? [])]);
    else if (items.length > 0 && (loose || isList)) items[items.length - 1].push(node);
    else items.push([node]);
    loose = node.type !== 'listItem' && (loose || !isList);
  }
  return items.map(content => withRequiredBlocks({ type: 'listItem', content }));
}

/** The text, images and line breaks of nodes, for a heading. A block in it is on a line of its own. */
function toInline(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  const out: LocalessRichTextNode[] = [];
  let afterBlock = false;
  for (const node of nodes) {
    const inline = isInlineNode(node) ? [node] : toInline(((node as any).content ?? []) as LocalessRichTextNode[]);
    if (inline.length === 0) continue;
    if (out.length > 0 && (afterBlock || !isInlineNode(node))) out.push({ type: 'hardBreak' });
    out.push(...inline);
    afterBlock = !isInlineNode(node);
  }
  return out;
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
  return [...toBlocks(outside), ...(rows.length > 0 ? [{ type: 'table' as const, content: rows }] : [])];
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

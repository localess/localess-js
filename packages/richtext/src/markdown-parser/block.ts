import type { LocalessRichTextNode } from '../model.js';
import { type UnsupportedTracker } from '../parse-common.js';
import { parseInline } from './inline.js';
import { parseTable, startsTable } from './table.js';

const ATX_HEADING = /^ {0,3}(#{1,6})(?=\s|$)(.*?)(?:\s#+)?\s*$/;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)\s*$/;
const FENCE = /^ {0,3}(`{3,}(?!.*`)|~{3,})\s*([^\s`]*)/;
const BULLET_ITEM = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED_ITEM = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const THEMATIC_BREAK = /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;
const BLOCKQUOTE = /^ {0,3}> ?(.*)$/;

/**
 * Parses Markdown block structure into model nodes.
 *
 * A documented **subset**, not CommonMark: ATX and setext headings,
 * paragraphs, bullet and ordered lists, fenced and indented code blocks,
 * blockquotes, thematic breaks, and pipe tables, which go through the
 * unsupported policy when the document is for a rich text field.
 */
export function parseBlocks(markdown: string, tracker: UnsupportedTracker): LocalessRichTextNode[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  return parseLines(lines, tracker);
}

function parseLines(lines: string[], tracker: UnsupportedTracker): LocalessRichTextNode[] {
  const nodes: LocalessRichTextNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === '') {
      index++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      const language = fence[2] || null;
      const body: string[] = [];
      index++;
      while (index < lines.length && !new RegExp(`^ {0,3}${marker}{${fence[1].length},}\\s*$`).test(lines[index])) {
        body.push(lines[index]);
        index++;
      }
      index++; // closing fence (or end of input)
      nodes.push(codeBlock(body.join('\n'), language));
      continue;
    }

    // Indented code block: four spaces, and not a list continuation.
    if (/^ {4}/.test(line) && line.trim() !== '') {
      const body: string[] = [];
      while (index < lines.length && (/^ {4}/.test(lines[index]) || lines[index].trim() === '')) {
        if (lines[index].trim() === '' && !hasMoreIndented(lines, index)) break;
        body.push(lines[index].replace(/^ {4}/, ''));
        index++;
      }
      nodes.push(codeBlock(body.join('\n'), null));
      continue;
    }

    const atx = ATX_HEADING.exec(line);
    if (atx) {
      const level = atx[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      nodes.push({ type: 'heading', attrs: { level }, content: parseInline(atx[2].trim(), tracker.forDisplay) });
      index++;
      continue;
    }

    // Checked before lists: `* * *` and `- - -` are breaks, not list items.
    if (THEMATIC_BREAK.test(line)) {
      nodes.push({ type: 'horizontalRule' });
      index++;
      continue;
    }

    if (BLOCKQUOTE.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length) {
        const current = lines[index];
        const match = BLOCKQUOTE.exec(current);
        if (match) {
          quoted.push(match[1]);
          index++;
          continue;
        }
        // Lazy continuation: an unmarked line continues a paragraph still open in the quote.
        if (current.trim() !== '' && quoted[quoted.length - 1].trim() !== '' && !startsBlock(current)) {
          quoted.push(current);
          index++;
          continue;
        }
        break;
      }
      const content = parseLines(quoted, tracker);
      nodes.push(content.length ? { type: 'blockquote', content } : { type: 'blockquote' });
      continue;
    }

    const listItem = BULLET_ITEM.exec(line) ?? ORDERED_ITEM.exec(line);
    if (listItem) {
      const [list, consumed] = parseList(lines, index, tracker);
      nodes.push(list);
      index = consumed;
      continue;
    }

    if (startsTable(lines, index)) {
      const [table, consumed] = parseTable(lines, index, startsBlock, tracker);
      nodes.push(...table);
      index = consumed;
      continue;
    }

    // Paragraph, possibly closed by a setext underline.
    const paragraph: string[] = [];
    let level: 1 | 2 | undefined;
    while (index < lines.length && lines[index].trim() !== '') {
      const current = lines[index];
      if (paragraph.length > 0) {
        if (SETEXT_UNDERLINE.test(current)) {
          level = current.trim().startsWith('=') ? 1 : 2;
          index++;
          break;
        }
        if (startsBlock(current) || startsTable(lines, index)) break;
      }
      paragraph.push(current.trimStart());
      index++;
    }
    const content = parseInline(joinLines(paragraph), tracker.forDisplay);
    if (level) nodes.push({ type: 'heading', attrs: { level }, content });
    // An image on its own is a block, so a component for it can render a `<figure>`, which a `<p>` cannot hold.
    else if (content.length === 1 && content[0].type === 'image') nodes.push(content[0]);
    else nodes.push({ type: 'paragraph', content });
  }

  return nodes;
}

/** Whether a line opens a block that interrupts a paragraph. */
function startsBlock(line: string): boolean {
  return (
    ATX_HEADING.test(line) ||
    FENCE.test(line) ||
    THEMATIC_BREAK.test(line) ||
    BLOCKQUOTE.test(line) ||
    BULLET_ITEM.test(line) ||
    ORDERED_ITEM.test(line)
  );
}

/** A blank line inside an indented code block only continues it if more indented content follows. */
function hasMoreIndented(lines: string[], index: number): boolean {
  for (let i = index + 1; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    return /^ {4}/.test(lines[i]);
  }
  return false;
}

/** Joins the lines of a paragraph as `parseInline` takes them: a newline is a hard break, a soft one a space. */
function joinLines(lines: string[]): string {
  return lines
    .map((line, index) => {
      if (index === lines.length - 1) return line.trimEnd();
      // An odd number of backslashes: the last one is not escaped itself.
      if (/\\*$/.exec(line)![0].length % 2 === 1) return `${line.slice(0, -1).trimEnd()}\n`;
      return `${line.trimEnd()}${line.endsWith('  ') ? '\n' : ' '}`;
    })
    .join('');
}

function codeBlock(text: string, language: string | null): LocalessRichTextNode {
  const node: any = { type: 'codeBlock' };
  if (language) node.attrs = { language };
  if (text !== '') node.content = [{ type: 'text', text }];
  return node as LocalessRichTextNode;
}

/** Parses one list and its nested lists, returning the node and the next line index. */
function parseList(lines: string[], start: number, tracker: UnsupportedTracker): [LocalessRichTextNode, number] {
  const first = BULLET_ITEM.exec(lines[start]) ?? ORDERED_ITEM.exec(lines[start])!;
  const ordered = ORDERED_ITEM.test(lines[start]);
  const baseIndent = first[1].length;

  const items: LocalessRichTextNode[] = [];
  let index = start;
  let startNumber: number | undefined;

  while (index < lines.length) {
    const line = lines[index];
    if (line.trim() === '') {
      const next = lines[index + 1];
      if (next === undefined || (next.trim() !== '' && indentOf(next) < baseIndent + 1 && !isItem(next))) break;
      index++;
      continue;
    }

    if (THEMATIC_BREAK.test(line)) break;
    const match = BULLET_ITEM.exec(line) ?? ORDERED_ITEM.exec(line);
    if (!match || indentOf(line) < baseIndent) break;
    if (indentOf(line) > baseIndent) break; // Handled as nested content below.
    if (ORDERED_ITEM.test(line) !== ordered) break;

    if (ordered && startNumber === undefined) startNumber = Number.parseInt((match as RegExpExecArray)[2], 10);

    const body = ordered ? (match as RegExpExecArray)[3] : (match as RegExpExecArray)[2];
    const childLines = [body];
    index++;

    // Continuation and nested lines belong to this item.
    while (index < lines.length) {
      const candidate = lines[index];
      if (candidate.trim() === '') {
        const next = lines[index + 1];
        if (next !== undefined && indentOf(next) > baseIndent) {
          childLines.push('');
          index++;
          continue;
        }
        break;
      }
      if (indentOf(candidate) > baseIndent) {
        childLines.push(candidate.slice(baseIndent + 2));
        index++;
        continue;
      }
      break;
    }

    items.push({ type: 'listItem', content: parseLines(childLines, tracker) });
  }

  const node: any = ordered ? { type: 'orderedList' } : { type: 'bulletList' };
  if (ordered && startNumber !== undefined && startNumber !== 1) node.attrs = { start: startNumber };
  node.content = items;
  return [node as LocalessRichTextNode, index];
}

function indentOf(line: string): number {
  return /^\s*/.exec(line)![0].length;
}

function isItem(line: string): boolean {
  return BULLET_ITEM.test(line) || ORDERED_ITEM.test(line);
}

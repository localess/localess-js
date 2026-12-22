import { sanitizeUrl } from './escape.js';
import { isNode } from './is-node.js';
import type { LocalessRichTextNode } from './model.js';

/** Where a lone image is a block of its own, next to paragraphs. */
const BLOCK_PARENTS = ['doc', 'listItem', 'blockquote'];

/**
 * Returns a node's children as they are rendered:
 *
 * - entries that are not nodes are dropped, and a `content` that is not an array is empty
 * - a table's rows are grouped under `thead` (the leading rows of only header cells) and `tbody`
 * - a cell that holds one paragraph holds its content instead, so its text has no `<p>` around it
 * - an image without a usable `src` is replaced by its `alt` text
 *
 * Content that is arranged already is returned as it is.
 */
export function arrangeContent(parent: string, content: unknown): LocalessRichTextNode[] {
  const nodes = Array.isArray(content) ? content.filter(isNode) : [];
  if (parent === 'table') return tableSections(nodes);
  if ((parent === 'tableHeader' || parent === 'tableCell') && nodes.length === 1 && nodes[0].type === 'paragraph') {
    return arrangeContent('paragraph', nodes[0].content);
  }
  const block = BLOCK_PARENTS.includes(parent) && !nodes.some(node => node.type === 'text');
  return nodes.flatMap(node => (node.type === 'image' && !hasUsableSrc(node) ? altText(node, block) : [node]));
}

function tableSections(nodes: LocalessRichTextNode[]): LocalessRichTextNode[] {
  if (nodes.some(node => isSection(node.type))) return nodes;
  const firstBodyRow = nodes.findIndex(node => !isHeaderRow(node));
  const split = firstBodyRow === -1 ? nodes.length : firstBodyRow;
  return [section('thead', nodes.slice(0, split)), section('tbody', nodes.slice(split))].flat();
}

function section(type: 'thead' | 'tbody', content: LocalessRichTextNode[]): LocalessRichTextNode[] {
  return content.length > 0 ? [{ type, content } as unknown as LocalessRichTextNode] : [];
}

function isSection(type: string): boolean {
  return type === 'thead' || type === 'tbody';
}

function isHeaderRow(node: LocalessRichTextNode): boolean {
  if (node.type !== 'tableRow' || !Array.isArray(node.content)) return false;
  const cells = node.content.filter(isNode);
  return cells.length > 0 && cells.every(cell => cell.type === 'tableHeader');
}

type ImageNode = Extract<LocalessRichTextNode, { type: 'image' }>;

function hasUsableSrc(node: ImageNode): boolean {
  return sanitizeUrl(String(node.attrs?.src ?? '')) !== '';
}

function altText(node: ImageNode, block: boolean): LocalessRichTextNode[] {
  const { alt } = node.attrs ?? {};
  if (typeof alt !== 'string' || alt === '') return [];
  const text: LocalessRichTextNode = { type: 'text', text: alt, ...(node.marks ? { marks: node.marks } : {}) };
  return [block ? { type: 'paragraph', content: [text] } : text];
}

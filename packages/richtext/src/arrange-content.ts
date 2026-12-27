import { assetOf } from './asset-of.js';
import { sanitizeUrl } from './escape.js';
import { isNode } from './is-node.js';
import type { LocalessRichTextAssetLink, LocalessRichTextInput, LocalessRichTextNode } from './model.js';
import { warnImageWithoutLink } from './warn-unknown.js';

/** Nodes that hold blocks, where an image can stand on its own next to paragraphs. */
const BLOCK_PARENTS = ['doc', 'listItem', 'blockquote', 'tableHeader', 'tableCell'];

export interface ArrangeContext {
  assetLink?: LocalessRichTextAssetLink;
  warned: Set<string>;
}

/**
 * Returns a node's children as they are rendered:
 *
 * - entries that are not nodes are dropped, and a `content` that is not an array is empty
 * - a table's rows are grouped under `thead` (the leading rows of only header cells) and `tbody`
 * - a cell that holds one paragraph holds its content instead, so its text has no `<p>` around it
 * - a list item that starts with an empty paragraph, which the editor needs there, and then holds another kind of
 *   block starts with that block
 * - an image that is alone in its paragraph, as the editor stores it, takes the paragraph's place, so a component
 *   for it can render a `<figure>`, which a `<p>` cannot hold
 * - an image of an asset gets the asset's address as its `src`
 * - an image without a usable `src` is replaced by its `alt` text
 *
 * Content that is arranged already is returned as it is.
 */
export function arrangeContent(parent: string, content: unknown, ctx: ArrangeContext): LocalessRichTextNode[] {
  const nodes = Array.isArray(content) ? content.filter(isNode) : [];
  if (parent === 'table') return tableSections(nodes);
  if ((parent === 'tableHeader' || parent === 'tableCell') && nodes.length === 1 && nodes[0].type === 'paragraph') {
    return arrangeContent('paragraph', nodes[0].content, ctx);
  }
  if (parent === 'listItem' && nodes.length > 1 && nodes[1].type !== 'paragraph' && isEmptyParagraph(nodes[0])) nodes.shift();
  const holdsBlocks = BLOCK_PARENTS.includes(parent);
  return nodes.flatMap(node => {
    const lone = holdsBlocks ? loneImage(node) : undefined;
    const source = lone ?? node;
    if (source.type !== 'image') return [node];
    const image = withAssetSrc(source, ctx);
    if (hasUsableSrc(image)) return [image];
    return altText(image, lone !== undefined || (holdsBlocks && !nodes.some(sibling => sibling.type === 'text')));
  });
}

/** The nodes of an input, arranged ({@link arrangeContent}) at the top level. */
export function arrangeInput(input: LocalessRichTextInput, ctx: ArrangeContext): LocalessRichTextNode[] {
  let nodes: LocalessRichTextNode[];
  if (!input) {
    nodes = [];
  } else if (Array.isArray(input)) {
    nodes = input as LocalessRichTextNode[];
  } else if ((input as { type?: string }).type === 'doc') {
    nodes = ((input as { content?: LocalessRichTextNode[] }).content ?? []) as LocalessRichTextNode[];
  } else if (typeof (input as { type?: string }).type === 'string') {
    nodes = [input as LocalessRichTextNode];
  } else {
    nodes = [];
  }
  return arrangeContent('doc', nodes, ctx);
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

function isEmptyParagraph(node: LocalessRichTextNode): boolean {
  return node.type === 'paragraph' && !(Array.isArray(node.content) && node.content.some(isNode));
}

type ImageNode = Extract<LocalessRichTextNode, { type: 'image' }>;

/** The image that is a paragraph's only content. */
function loneImage(node: LocalessRichTextNode): ImageNode | undefined {
  if (node.type !== 'paragraph' || !Array.isArray(node.content)) return undefined;
  const content = node.content.filter(isNode);
  return content.length === 1 && content[0].type === 'image' ? content[0] : undefined;
}

function withAssetSrc(node: ImageNode, ctx: ArrangeContext): ImageNode {
  const asset = assetOf(node.attrs);
  if (!asset) return node;
  const src = ctx.assetLink?.(asset);
  if (src) return { ...node, attrs: { ...node.attrs, src } };
  if (!hasUsableSrc(node)) warnImageWithoutLink(ctx.warned);
  return node;
}

function hasUsableSrc(node: ImageNode): boolean {
  return sanitizeUrl(String(node.attrs?.src ?? '')) !== '';
}

function altText(node: ImageNode, block: boolean): LocalessRichTextNode[] {
  const { alt } = node.attrs ?? {};
  if (typeof alt !== 'string' || alt === '') return [];
  const text: LocalessRichTextNode = { type: 'text', text: alt, ...(node.marks ? { marks: node.marks } : {}) };
  return [block ? { type: 'paragraph', content: [text] } : text];
}

import type { LocalessRichTextMark } from './model.js';
import { usableMarks } from './usable-marks.js';

export interface MarkTreeText {
  kind: 'text';
  text: string;
}
export interface MarkTreeMark<TNode = never> {
  kind: 'mark';
  mark: LocalessRichTextMark;
  children: MarkTreeSegment<TNode>[];
}
/** A node of a run that is not `text` (`image`, `hardBreak`), without its `marks`, which are around it. */
export interface MarkTreeNode<TNode> {
  kind: 'node';
  node: TNode;
}
/** `TNode` is the type of the nodes other than `text` in the run; without them there is no `node` segment. */
export type MarkTreeSegment<TNode = never> = MarkTreeText | MarkTreeMark<TNode> | ([TNode] extends [never] ? never : MarkTreeNode<TNode>);

interface MarkTreeTextInput {
  type?: 'text';
  text: string;
  marks?: LocalessRichTextMark[];
}

/** Deep equality of two marks (type + attrs). Attr key order must match, which holds for editor-produced documents. */
export function marksEqual(a: LocalessRichTextMark, b: LocalessRichTextMark): boolean {
  return a.type === b.type && JSON.stringify((a as any).attrs ?? {}) === JSON.stringify((b as any).attrs ?? {});
}

/**
 * Folds a run of consecutive inline nodes (`isInlineNode`) into a tree in which adjacent nodes
 * sharing the same outer marks share one wrapper — the same merging
 * ProseMirror's DOM serializer performs, so output matches TipTap's
 * `generateHTML` (one `<a>` per link span, `<strong>a<em>b</em></strong>`
 * instead of sibling `<strong>` wrappers).
 *
 * A `text` that is not a string is read as `''`; entries of `marks` that are not
 * marks are dropped, and a `marks` that is not an array is ignored. So is a `link`
 * with no usable `href` (empty, or a URL `sanitizeUrl` refuses): its text stays.
 */
export function buildMarkTree(nodes: MarkTreeTextInput[]): MarkTreeSegment[];
export function buildMarkTree<TNode extends { type: string }>(nodes: Array<MarkTreeTextInput | TNode>): MarkTreeSegment<TNode>[];
export function buildMarkTree(
  nodes: Array<{ type?: string; text?: unknown; marks?: LocalessRichTextMark[] }>
): MarkTreeSegment<{ type?: string }>[] {
  const root: MarkTreeSegment<{ type?: string }>[] = [];
  const stack: MarkTreeMark<{ type?: string }>[] = [];

  for (const node of nodes) {
    const marks = usableMarks(node.marks);
    let depth = 0;
    while (depth < stack.length && depth < marks.length && marksEqual(stack[depth].mark, marks[depth])) {
      depth++;
    }
    stack.length = depth;
    for (let i = depth; i < marks.length; i++) {
      const segment: MarkTreeMark<{ type?: string }> = { kind: 'mark', mark: marks[i], children: [] };
      (stack.length > 0 ? stack[stack.length - 1].children : root).push(segment);
      stack.push(segment);
    }
    (stack.length > 0 ? stack[stack.length - 1].children : root).push(leaf(node));
  }
  return root;
}

function leaf(node: { type?: string; text?: unknown; marks?: unknown }): MarkTreeText | MarkTreeNode<{ type?: string }> {
  if (node.type === undefined || node.type === 'text') return { kind: 'text', text: typeof node.text === 'string' ? node.text : '' };
  const unmarked = { ...node };
  delete unmarked.marks;
  return { kind: 'node', node: unmarked };
}

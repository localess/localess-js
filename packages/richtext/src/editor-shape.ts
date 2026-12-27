import type { LocalessRichTextMark, LocalessRichTextNode } from './model.js';

/**
 * A node with the blocks the editor does not go without: a list item starts with a paragraph, and a quote or a
 * table cell holds a block, if only an empty paragraph. The editor opens a document that breaks these rules
 * without a word, and then throws on edits, such as a new line in a list item that starts with a heading.
 */
export function withRequiredBlocks(node: LocalessRichTextNode): LocalessRichTextNode {
  if (node.type !== 'listItem' && node.type !== 'blockquote' && node.type !== 'tableHeader' && node.type !== 'tableCell') return node;
  const content = node.content ?? [];
  const complete = node.type === 'listItem' ? content[0]?.type === 'paragraph' : content.length > 0;
  return complete ? node : { ...node, content: [{ type: 'paragraph' }, ...content] };
}

/** `marks` with `mark` added, in place of one of its type: a text has each mark once, and the innermost link is its link. */
export function addMark(marks: LocalessRichTextMark[], mark: LocalessRichTextMark): LocalessRichTextMark[] {
  return marks.some(({ type }) => type === mark.type) ? marks.map(other => (other.type === mark.type ? mark : other)) : [...marks, mark];
}

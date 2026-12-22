const INLINE_TYPES = ['text', 'image', 'hardBreak'];

/**
 * Whether a node goes in a line of text, and so can carry marks: `text`, `image` and `hardBreak`. Adjacent ones
 * are rendered as one run, through `buildMarkTree`.
 */
export function isInlineNode(node: { type: string }): boolean {
  return INLINE_TYPES.includes(node.type);
}

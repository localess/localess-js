import type { LocalessRichTextNode } from './model.js';

/** Whether an entry of a document is a node: an object with a string `type`. */
export function isNode(value: unknown): value is LocalessRichTextNode {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

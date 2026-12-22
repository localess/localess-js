import { arrangeContent } from './arrange-content.js';
import type { LocalessRichTextInput, LocalessRichTextNode, LocalessRichTextNodeWithKey } from './model.js';

export interface NormalizeInputOptions {
  /**
   * Inject recursive `_key` values (`paragraph-1`, `text-3`, …) for keyed renderers. The result is then a
   * copy arranged for rendering at every depth: entries that are not nodes are dropped, a `content` that is
   * not an array becomes `[]`, a table's rows are grouped under `thead` and `tbody`, a cell that holds one
   * paragraph holds its content instead, and an image without a usable `src` becomes its `alt` text.
   */
  withKeys?: boolean;
}

/**
 * Flattens any accepted rich text input (document, node, node array, or the
 * loose `ContentRichText` shape from `@localess/model`) into a node list.
 * Entries that are not nodes (`null`, a string, an object without a string `type`)
 * are dropped, and an image without a usable `src` becomes its `alt` text. Never throws; malformed input yields `[]`.
 */
export function normalizeInput(input: LocalessRichTextInput, options: NormalizeInputOptions = {}): LocalessRichTextNodeWithKey[] {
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
  nodes = arrangeContent('doc', nodes);
  return options.withKeys ? addKeys(nodes, {}) : nodes;
}

function addKeys(nodes: LocalessRichTextNode[], counters: Record<string, number>): LocalessRichTextNodeWithKey[] {
  return nodes.map(node => {
    counters[node.type] = (counters[node.type] ?? 0) + 1;
    const keyed: any = { ...node, _key: `${node.type}-${counters[node.type]}` };
    if (keyed.content !== undefined) {
      keyed.content = addKeys(arrangeContent(node.type, keyed.content), counters);
    }
    return keyed;
  });
}

import { arrangeContent, type ArrangeContext, arrangeInput } from './arrange-content.js';
import type { LocalessRichTextAssetLink, LocalessRichTextInput, LocalessRichTextNode, LocalessRichTextNodeWithKey } from './model.js';

export interface NormalizeInputOptions {
  /**
   * Inject recursive `_key` values (`paragraph-1`, `text-3`, …) for keyed renderers. The result is then a
   * copy arranged for rendering at every depth: entries that are not nodes are dropped, a `content` that is
   * not an array becomes `[]`, a table's rows are grouped under `thead` and `tbody`, a cell that holds one
   * paragraph holds its content instead, and an image without a usable `src` becomes its `alt` text.
   */
  withKeys?: boolean;
  /**
   * Builds the `src` of the images that show an asset, e.g. `client.assetLink`. Without it they become their
   * `alt` text.
   */
  assetLink?: LocalessRichTextAssetLink;
}

/**
 * Flattens any accepted rich text input (document, node, node array, or the
 * loose `ContentRichText` shape from `@localess/model`) into a node list.
 * Entries that are not nodes (`null`, a string, an object without a string `type`)
 * are dropped, and an image without a usable `src` becomes its `alt` text. Never throws; malformed input yields `[]`.
 */
export function normalizeInput(input: LocalessRichTextInput, options: NormalizeInputOptions = {}): LocalessRichTextNodeWithKey[] {
  const ctx: ArrangeContext = { assetLink: options.assetLink, warned: new Set() };
  const nodes = arrangeInput(input, ctx);
  return options.withKeys ? addKeys(nodes, {}, ctx) : nodes;
}

function addKeys(nodes: LocalessRichTextNode[], counters: Record<string, number>, ctx: ArrangeContext): LocalessRichTextNodeWithKey[] {
  return nodes.map(node => {
    counters[node.type] = (counters[node.type] ?? 0) + 1;
    const keyed: any = { ...node, _key: `${node.type}-${counters[node.type]}` };
    if (keyed.content !== undefined) {
      keyed.content = addKeys(arrangeContent(node.type, keyed.content, ctx), counters, ctx);
    }
    return keyed;
  });
}

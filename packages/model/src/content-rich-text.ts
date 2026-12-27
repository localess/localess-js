import type { ContentAsset } from './content-asset.js';

/**
 * A rich text mark: inline formatting on a `text` node (`bold`, `italic`, `link` with `attrs.href`, …).
 */
export type ContentRichTextMark = {
  /**
   * The mark's name, e.g. `bold` or `link`.
   */
  type: string;

  /**
   * The mark's attributes, e.g. `href` and `target` of a `link`.
   */
  attrs?: Record<string, string | number | boolean | null | undefined>;
};

/**
 * A rich text field value as Localess stores it (TipTap JSON): a `doc` node whose `content` holds the block nodes, down
 * to `text` nodes. `@localess/richtext` has the exact node set the editor produces and renders it.
 */
export type ContentRichText = {
  /**
   * The node's name: `doc` for a field value, then `paragraph`, `heading`, `text`, ….
   */
  type: string;

  /**
   * The child nodes.
   */
  content?: ContentRichText[];

  /**
   * The text of a `text` node.
   */
  text?: string;

  /**
   * The formatting of a `text` node.
   */
  marks?: ContentRichTextMark[];

  /**
   * The node's attributes, e.g. `level` of a `heading`, or the `asset` an `image` shows.
   */
  attrs?: Record<string, string | number | boolean | ContentAsset | null | undefined>;

  /**
   * Never set: tells a rich text value apart from a `ContentLink`, `ContentAsset` or `ContentReference`, which carry one.
   */
  kind?: never;
};

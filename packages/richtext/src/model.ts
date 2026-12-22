import type { ContentAsset, ContentRichText } from '@localess/model';

/**
 * Attributes of a `link` mark as stored by the Localess Studio editor
 * (TipTap Link extension JSON).
 */
export type LocalessRichTextLinkAttrs = {
  href: string;
  target?: string | null;
  rel?: string | null;
  class?: string | null;
};

/**
 * A rich text mark — inline formatting applied to a `text`, `image` or `hardBreak` node.
 * Exactly the mark set the Localess Studio editor can produce.
 */
export type LocalessRichTextMark =
  | { type: 'bold' }
  | { type: 'italic' }
  | { type: 'strike' }
  | { type: 'underline' }
  | { type: 'code' }
  | { type: 'link'; attrs: LocalessRichTextLinkAttrs };

/** Attributes of an `image` node: it shows an `asset` of the space, or the image at `src`. */
export type LocalessRichTextImageAttrs = {
  /** An asset, whose address {@link LocalessRichTextAssetLink} builds. It goes before `src`. */
  asset?: ContentAsset | null;
  src?: string | null;
  alt?: string | null;
  title?: string | null;
};

/**
 * Builds the address of an asset an image shows: the client's `assetLink`, or a function that adds transform
 * parameters to it. An image without an address renders as its `alt` text.
 */
export type LocalessRichTextAssetLink = (asset: ContentAsset) => string;

/** Attributes of a `tableHeader` or `tableCell` node. */
export type LocalessRichTextTableCellAttrs = {
  align?: 'left' | 'center' | 'right' | null;
  colspan?: number;
  rowspan?: number;
};

/**
 * A rich text node: what the editor of a rich text field can produce. For a document you store in a field, put an
 * `image` inside a `paragraph` or a `heading`, start every `listItem` with a `paragraph`, and give a `blockquote`
 * and a table cell a block, if only an empty `paragraph`.
 */
export type LocalessRichTextNode =
  | { type: 'paragraph'; content?: LocalessRichTextNode[] }
  | { type: 'heading'; attrs: { level: 1 | 2 | 3 | 4 | 5 | 6 }; content?: LocalessRichTextNode[] }
  | { type: 'bulletList'; content?: LocalessRichTextNode[] }
  | { type: 'orderedList'; attrs?: { start?: number }; content?: LocalessRichTextNode[] }
  | { type: 'listItem'; content?: LocalessRichTextNode[] }
  | { type: 'codeBlock'; attrs?: { language?: string | null }; content?: LocalessRichTextNode[] }
  | { type: 'blockquote'; content?: LocalessRichTextNode[] }
  | { type: 'horizontalRule' }
  | { type: 'table'; content?: LocalessRichTextNode[] }
  | { type: 'tableRow'; content?: LocalessRichTextNode[] }
  | { type: 'tableHeader'; attrs?: LocalessRichTextTableCellAttrs; content?: LocalessRichTextNode[] }
  | { type: 'tableCell'; attrs?: LocalessRichTextTableCellAttrs; content?: LocalessRichTextNode[] }
  | { type: 'image'; attrs: LocalessRichTextImageAttrs; marks?: LocalessRichTextMark[] }
  | { type: 'hardBreak'; marks?: LocalessRichTextMark[] }
  | { type: 'text'; text: string; marks?: LocalessRichTextMark[] };

/** A node with an optional stable key injected by `normalizeInput(input, { withKeys: true })`. */
export type LocalessRichTextNodeWithKey = LocalessRichTextNode & { _key?: string };

/** The root document node (`getJSON()` output of the Studio editor). */
export interface LocalessRichTextDocument {
  type: 'doc';
  content?: LocalessRichTextNode[];
}

/**
 * Re-exported from `@localess/model` so `LocalessRichTextInput` accepts
 * `ContentRichText` values without casting.
 */
export type { ContentRichText };

/** Anything a render function accepts. */
export type LocalessRichTextInput =
  LocalessRichTextDocument | LocalessRichTextNode | LocalessRichTextNode[] | ContentRichText | null | undefined;

/** Union of every known node and mark type name. */
export type LocalessRichTextElement = LocalessRichTextNode['type'] | LocalessRichTextMark['type'] | 'doc';

/**
 * The props a component renderer (`@localess/react`, `@localess/vue`) gets for each node and mark type, besides
 * its children. An absent or empty value is left out. React names `class` `className`. `heading` stands for every
 * level, `h1` to `h6` for one.
 */
export interface LocalessRichTextComponentProps {
  paragraph: object;
  /** `text` is the heading's plain text, for an anchor `id`. */
  heading: { level: 1 | 2 | 3 | 4 | 5 | 6; text: string };
  /** A heading of this level only. */
  h1: { level: 1; text: string };
  h2: { level: 2; text: string };
  h3: { level: 3; text: string };
  h4: { level: 4; text: string };
  h5: { level: 5; text: string };
  h6: { level: 6; text: string };
  bulletList: object;
  /** `start` is absent for a list that starts at 1. */
  orderedList: { start?: number };
  listItem: object;
  /** `text` is the code, for a syntax highlighter. */
  codeBlock: { language?: string; text: string };
  blockquote: object;
  horizontalRule: object;
  /** The children are the `<thead>` and `<tbody>`. */
  table: object;
  tableRow: object;
  /** `colspan` and `rowspan` are absent for a cell that spans one. */
  tableHeader: { align?: 'left' | 'center' | 'right'; colspan?: number; rowspan?: number };
  /** As `tableHeader`. */
  tableCell: { align?: 'left' | 'center' | 'right'; colspan?: number; rowspan?: number };
  /**
   * `src` is never empty, and has passed `sanitizeUrl`. `alt` is `''` for an image without one. `asset` is the
   * asset of the space it shows, to build other sizes of it; it is not an attribute of an `<img>`.
   */
  image: { src: string; alt: string; title?: string; asset?: ContentAsset };
  hardBreak: object;
  /** `marks` holds the formatting, which a custom `text` renderer has to apply itself. */
  text: { text: string; marks?: LocalessRichTextMark[] };
  bold: object;
  italic: object;
  strike: object;
  underline: object;
  code: object;
  /** `href` is never empty, and has passed `sanitizeUrl`. */
  link: { href: string; target?: string; rel?: string; class?: string };
}

/** Attributes to set on an element. `null` or `undefined` leaves one out, even one the editor set. */
export type LocalessRichTextAttributeValues = Record<string, string | number | null | undefined>;

/**
 * Attributes to add to the default element of each node and mark type: an object, or a function of the
 * element's {@link LocalessRichTextComponentProps}. A `class` is added to the editor's; any other value
 * replaces it. A `codeBlock`'s go on its `<pre>`. A heading gets those of `heading` and of its level (`h1` to
 * `h6`), which wins. A type with a custom renderer ignores them.
 *
 * @example
 * ```ts
 * const attributes: LocalessRichTextAttributes = {
 *   link: { class: 'link' },
 *   heading: ({ text }) => ({ id: slugify(text) }),
 *   h1: { class: 'title' },
 * };
 * ```
 */
export type LocalessRichTextAttributes<TValues = LocalessRichTextAttributeValues> = {
  [K in Exclude<keyof LocalessRichTextComponentProps, 'text'>]?: TValues | ((props: LocalessRichTextComponentProps[K]) => TValues);
};

/**
 * Props passed to a custom string renderer. `children` is the pre-rendered content of
 * the node/mark; `context.renderers` is the override map with the current
 * type unset (loop prevention) for safe re-entrant rendering, and `context.assetLink` the option of that name.
 */
export interface LocalessRichTextRendererProps<TOut> {
  type: string;
  attrs?: Record<string, any>;
  text?: string;
  marks?: LocalessRichTextMark[];
  content?: LocalessRichTextNode[];
  children: TOut;
  context: { renderers?: LocalessRichTextRenderers<TOut>; assetLink?: LocalessRichTextAssetLink };
  _key?: string;
}

/** A custom renderer for one node or mark type. */
export type LocalessRichTextRenderer<TOut> = (props: LocalessRichTextRendererProps<TOut>) => TOut;

/**
 * Override map: node/mark type name → custom renderer. `h1` to `h6` override one heading level, before
 * `heading`. Unknown type names are
 * allowed — that is the forward-compat seam for future node types.
 */
export type LocalessRichTextRenderers<TOut> = Record<string, LocalessRichTextRenderer<TOut> | undefined>;

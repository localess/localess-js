/** Declarative default rendering for one node/mark type. */
export interface RichTextRenderSpec {
  tag?: string;
  /** Dynamic tag resolution (heading levels). Wins over `tag`. */
  resolve?: (attrs: Record<string, any> | undefined) => string;
  /** Render children inside this element. */
  content?: boolean;
  /** Void element (`<hr>`, `<img>`, `<br>`): no children, no closing tag. */
  void?: boolean;
  /** Static nested structure; node attrs attach to the child with `content: true`. */
  children?: Array<{ tag: string; content?: boolean }>;
}

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6];

/** Invalid levels fall back to h1, matching TipTap's first-configured-level behavior. */
export function resolveHeadingTag(attrs: Record<string, any> | undefined): string {
  const level = attrs?.level;
  return `h${HEADING_LEVELS.includes(level) ? level : 1}`;
}

/** A map without `Object.prototype`, so a type named `constructor` in the content is an unknown type. */
function byType<T>(specs: Record<string, T>): Record<string, T> {
  return Object.assign(Object.create(null), specs);
}

/**
 * `thead` and `tbody` are not content: `normalizeInput` groups a table's rows under them.
 * `null` = transparent (render children only, no element). Missing key = unknown type.
 */
export const NODE_RENDER_MAP: Record<string, RichTextRenderSpec | null> = byType<RichTextRenderSpec | null>({
  doc: null,
  text: null,
  paragraph: { tag: 'p', content: true },
  heading: { resolve: resolveHeadingTag, content: true },
  bulletList: { tag: 'ul', content: true },
  orderedList: { tag: 'ol', content: true },
  listItem: { tag: 'li', content: true },
  codeBlock: { tag: 'pre', children: [{ tag: 'code', content: true }] },
  blockquote: { tag: 'blockquote', content: true },
  horizontalRule: { tag: 'hr', void: true },
  table: { tag: 'table', content: true },
  thead: { tag: 'thead', content: true },
  tbody: { tag: 'tbody', content: true },
  tableRow: { tag: 'tr', content: true },
  tableHeader: { tag: 'th', content: true },
  tableCell: { tag: 'td', content: true },
  image: { tag: 'img', void: true },
  hardBreak: { tag: 'br', void: true },
});

export const MARK_RENDER_MAP: Record<string, RichTextRenderSpec> = byType({
  bold: { tag: 'strong', content: true },
  italic: { tag: 'em', content: true },
  strike: { tag: 's', content: true },
  underline: { tag: 'u', content: true },
  code: { tag: 'code', content: true },
  link: { tag: 'a', content: true },
});

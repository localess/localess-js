import { isAttributeName } from './attribute-name.js';
import { componentProps, mergeAttributes, processAttrs, resolveAttributes, resolveOverride } from './attrs.js';
import { isInlineNode } from './inline-nodes.js';
import { buildMarkTree, type MarkTreeSegment } from './marks.js';
import type { LocalessRichTextAssetLink, LocalessRichTextInput, LocalessRichTextNode } from './model.js';
import { normalizeInput } from './normalize.js';
import { MARK_RENDER_MAP, NODE_RENDER_MAP } from './render-map.js';
import { warnUnknown } from './warn-unknown.js';

export interface RichTextTreeText {
  kind: 'text';
  text: string;
}
export interface RichTextTreeElement<TComponent> {
  kind: 'element';
  tag: string;
  /** Attributes ready to set: none is `null` or `undefined`, and a link's `href` or an image's `src` has passed `sanitizeUrl`. */
  attrs: Record<string, any>;
  /** Empty for a void element (`<hr>`, `<img>`, `<br>`) too. */
  children: RichTextTreeNode<TComponent>[];
}
export interface RichTextTreeComponent<TComponent> {
  kind: 'component';
  component: TComponent;
  /** What `componentProps` returns for the node or mark. */
  props: Record<string, any>;
  children: RichTextTreeNode<TComponent>[];
}
export type RichTextTreeNode<TComponent> = RichTextTreeText | RichTextTreeElement<TComponent> | RichTextTreeComponent<TComponent>;

export interface RichTextTreeOptions<TComponent> {
  /** Components that replace the default elements, per type. */
  components?: Record<string, TComponent | undefined>;
  /** Attributes to add to the default elements, per type ({@link resolveAttributes}). */
  attributes?: object;
  /** Builds the `src` of the images that show an asset. Without it they become their `alt` text. */
  assetLink?: LocalessRichTextAssetLink;
}

interface Ctx<TComponent> extends RichTextTreeOptions<TComponent> {
  warned: Set<string>;
}

/**
 * Resolves rich text into the text, elements and components to render, for a framework whose templates
 * create the elements: the template only walks the tree. Marks are merged ({@link buildMarkTree}), overrides
 * and attributes applied, and unknown types without a component skipped with a warning.
 */
export function buildRichTextTree<TComponent>(
  input: LocalessRichTextInput,
  options: RichTextTreeOptions<TComponent> = {}
): RichTextTreeNode<TComponent>[] {
  return fromNodes(normalizeInput(input, { withKeys: true, assetLink: options.assetLink }), { ...options, warned: new Set() });
}

function fromNodes<T>(nodes: LocalessRichTextNode[], ctx: Ctx<T>): RichTextTreeNode<T>[] {
  const out: RichTextTreeNode<T>[] = [];
  let i = 0;
  while (i < nodes.length) {
    if (!inRun(nodes[i], ctx)) {
      out.push(...fromNode(nodes[i], ctx));
      i++;
      continue;
    }
    const run: LocalessRichTextNode[] = [];
    while (i < nodes.length && inRun(nodes[i], ctx)) {
      run.push(nodes[i]);
      i++;
    }
    out.push(...fromSegments(buildMarkTree(run), ctx));
  }
  return out;
}

/** A `text` with a component of its own is not part of a run: the component applies its marks. */
function inRun<T>(node: LocalessRichTextNode, ctx: Ctx<T>): boolean {
  return isInlineNode(node) && !(node.type === 'text' && resolveOverride(node, ctx.components));
}

function fromNode<T>(node: LocalessRichTextNode, ctx: Ctx<T>): RichTextTreeNode<T>[] {
  const content = (node as { content?: LocalessRichTextNode[] }).content ?? [];
  const custom = resolveOverride(node, ctx.components);
  if (custom) {
    const props = componentProps(node);
    const children: RichTextTreeNode<T>[] = node.type === 'text' ? [{ kind: 'text', text: props.text }] : fromNodes(content, ctx);
    return [{ kind: 'component', component: custom.override, props, children }];
  }
  const spec = NODE_RENDER_MAP[node.type];
  if (spec === undefined) {
    warnUnknown(ctx.warned, node.type);
    return [];
  }
  if (spec === null) return fromNodes(content, ctx);
  const stored = (node as { attrs?: Record<string, any> }).attrs;
  const attrs = processAttrs(node.type, stored);
  const added = resolveAttributes(node, ctx.attributes);
  let children = spec.void ? [] : fromNodes(content, ctx);
  for (const child of [...(spec.children ?? [])].reverse()) {
    children = [element(child.tag, child.content ? attrs : {}, children)];
  }
  const tag = spec.resolve ? spec.resolve(stored) : spec.tag!;
  return [element(tag, mergeAttributes(spec.children ? {} : attrs, added), children)];
}

function fromSegments<T>(segments: MarkTreeSegment<LocalessRichTextNode>[], ctx: Ctx<T>): RichTextTreeNode<T>[] {
  return segments.flatMap((segment): RichTextTreeNode<T>[] => {
    if (segment.kind === 'text') return [{ kind: 'text', text: segment.text }];
    if (segment.kind === 'node') return fromNode(segment.node, ctx);
    const { mark } = segment;
    const children = fromSegments(segment.children, ctx);
    const custom = resolveOverride(mark, ctx.components);
    if (custom) return [{ kind: 'component', component: custom.override, props: componentProps(mark), children }];
    const spec = MARK_RENDER_MAP[mark.type];
    if (!spec) {
      warnUnknown(ctx.warned, mark.type);
      return children;
    }
    const attrs = processAttrs(mark.type, (mark as { attrs?: Record<string, any> }).attrs);
    return [element(spec.tag!, mergeAttributes(attrs, resolveAttributes(mark, ctx.attributes)), children)];
  });
}

function element<T>(tag: string, attrs: Record<string, any>, children: RichTextTreeNode<T>[]): RichTextTreeElement<T> {
  const usable = Object.entries(attrs).filter(([name, value]) => value !== null && value !== undefined && isAttributeName(name));
  return { kind: 'element', tag, attrs: Object.fromEntries(usable), children };
}

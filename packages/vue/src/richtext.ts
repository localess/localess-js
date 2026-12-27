import {
  buildMarkTree,
  componentProps,
  escapeAttr,
  escapeHtml,
  isInlineNode,
  type LocalessRichTextAssetLink,
  type LocalessRichTextAttributes,
  type LocalessRichTextComponentProps,
  type LocalessRichTextHtmlOptions,
  type LocalessRichTextInput,
  type LocalessRichTextNodeWithKey,
  type LocalessRichTextRenderers,
  MARK_RENDER_MAP,
  type MarkTreeSegment,
  NODE_RENDER_MAP,
  normalizeInput,
  processAttrs,
  renderRichTextToHtml,
  resolveAttributes,
  resolveOverride,
  sanitizeUrl,
} from '@localess/richtext';
import { type Component, createTextVNode, Fragment, h, mergeProps, type VNodeChild } from 'vue';

import { resolveAsset } from './client.js';

type KnownComponents = { [K in keyof LocalessRichTextComponentProps]?: Component };

/**
 * Override map: node/mark type → Vue component; children arrive as the default slot, and the props are
 * `LocalessRichTextComponentProps[type]`. `h1` to `h6` replace one heading level, before `heading`. A type the model does not have is allowed; its component gets the
 * stored attributes as `attrs`.
 */
export interface LocalessVueRichTextComponents extends KnownComponents {
  [type: string]: Component | undefined;
}

/**
 * Attributes to add to the default element of each node and mark type: an object, or a function of the
 * props a component of that type gets. They merge as Vue merges attributes: `class`, `style` and listeners
 * are added to the editor's, any other value replaces it, and `null` or `undefined` leaves the attribute out.
 * A `codeBlock`'s go on its `<pre>`. A type with a component in `components` ignores them.
 */
export type LocalessVueRichTextAttributes = LocalessRichTextAttributes<Record<string, unknown>>;

export interface LocalessVueRichTextOptions {
  /** Components that replace the default elements, per type. */
  components?: LocalessVueRichTextComponents;
  /** Attributes to add to the default elements, per type. */
  attributes?: LocalessVueRichTextAttributes;
  /** Builds the `src` of the images that show an asset, by default `resolveAsset`. */
  assetLink?: LocalessRichTextAssetLink;
}

interface Ctx {
  attributes?: LocalessVueRichTextAttributes;
  components?: LocalessVueRichTextComponents;
  warned: Set<string>;
}

export {
  escapeAttr,
  escapeHtml,
  type LocalessRichTextAssetLink,
  type LocalessRichTextComponentProps,
  type LocalessRichTextHtmlOptions,
  type LocalessRichTextInput,
  type LocalessRichTextRenderers,
  renderRichTextToHtml,
  sanitizeUrl,
};

/**
 * Renders a Localess rich text field to Vue VNodes.
 *
 * @example
 * ```ts
 * h('article', renderRichText(data.body))
 * ```
 */
export function renderRichText(content: LocalessRichTextInput, options: LocalessVueRichTextOptions = {}): VNodeChild {
  const nodes = normalizeInput(content, { withKeys: true, assetLink: options.assetLink ?? resolveAsset });
  if (nodes.length === 0) return null;
  return renderNodes(nodes, { components: options.components, attributes: options.attributes, warned: new Set() });
}

function renderNodes(nodes: LocalessRichTextNodeWithKey[], ctx: Ctx): VNodeChild[] {
  const out: VNodeChild[] = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    if (inRun(node, ctx)) {
      const run: LocalessRichTextNodeWithKey[] = [];
      while (i < nodes.length && inRun(nodes[i], ctx)) {
        run.push(nodes[i]);
        i++;
      }
      out.push(...renderSegments(buildMarkTree(run), ctx, `run-${node._key}`));
    } else {
      const rendered = renderNode(node, ctx);
      // Skipped (unknown) nodes return null — dropping them avoids Vue's `<!---->` comment placeholders.
      if (rendered !== null) out.push(rendered);
      i++;
    }
  }
  return out;
}

/** A `text` with a component of its own is not part of a run: the component applies its marks. */
function inRun(node: LocalessRichTextNodeWithKey, ctx: Ctx): boolean {
  return isInlineNode(node) && !(node.type === 'text' && ctx.components?.text);
}

function renderNode(node: LocalessRichTextNodeWithKey, ctx: Ctx): VNodeChild {
  const key = node._key;
  const custom = resolveOverride<Component>(node, ctx.components)?.override;
  if (custom) {
    const props = componentProps(node);
    const children = node.type === 'text' ? [createTextVNode(props.text)] : renderNodes(((node as any).content ?? []) as any, ctx);
    return h(custom as any, { key, ...props }, { default: () => children });
  }
  if (node.type === 'text') {
    return h(Fragment, { key }, renderSegments(buildMarkTree([node]), ctx, key ?? 'text'));
  }
  const spec = NODE_RENDER_MAP[node.type];
  if (spec === undefined) {
    warnUnknown(ctx, node.type);
    return null;
  }
  const children = renderNodes(((node as any).content ?? []) as any, ctx);
  if (spec === null) {
    return h(Fragment, { key }, children);
  }
  const attrs = processAttrs(node.type, (node as any).attrs);
  const added = resolveAttributes(node, ctx.attributes);
  if (spec.void) {
    return h(spec.tag!, { key, ...mergeProps(attrs, ...added) });
  }
  if (spec.children) {
    let inner: VNodeChild = children;
    for (let i = spec.children.length - 1; i >= 0; i--) {
      const child = spec.children[i];
      inner = h(child.tag, child.content ? attrs : {}, inner as any);
    }
    return h(spec.tag!, { key, ...mergeProps(...added) }, inner as any);
  }
  const tag = spec.resolve ? spec.resolve((node as any).attrs) : spec.tag!;
  return h(tag, { key, ...mergeProps(attrs, ...added) }, children);
}

function renderSegments(segments: MarkTreeSegment<LocalessRichTextNodeWithKey>[], ctx: Ctx, keyPrefix: string): VNodeChild[] {
  return segments.map((segment, index) => {
    const key = `${keyPrefix}-${index}`;
    if (segment.kind === 'text') return createTextVNode(segment.text);
    if (segment.kind === 'node') return renderNode(segment.node, ctx);
    const children = renderSegments(segment.children, ctx, key);
    const custom = resolveOverride<Component>(segment.mark, ctx.components)?.override;
    if (custom) {
      return h(custom as any, { key, ...componentProps(segment.mark) }, { default: () => children });
    }
    const spec = MARK_RENDER_MAP[segment.mark.type];
    if (!spec) {
      warnUnknown(ctx, segment.mark.type);
      return h(Fragment, { key }, children);
    }
    const attrs = processAttrs(segment.mark.type, (segment.mark as any).attrs);
    return h(spec.tag!, { key, ...mergeProps(attrs, ...resolveAttributes(segment.mark, ctx.attributes)) }, children);
  });
}

/** One whole expression, which a bundler replaces: a browser has no `process` to check for. */
function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production';
  } catch {
    return false;
  }
}

function warnUnknown(ctx: Ctx, type: string): void {
  if (isProduction()) return;
  if (ctx.warned.has(type)) return;
  ctx.warned.add(type);
  console.warn(`[@localess/richtext] Unknown rich text element "${type}" was skipped. Provide a custom renderer to handle it.`);
}

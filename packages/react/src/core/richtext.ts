import {
  buildMarkTree,
  componentProps,
  isInlineNode,
  type LocalessRichTextAssetLink,
  type LocalessRichTextComponentProps,
  type LocalessRichTextInput,
  type LocalessRichTextNodeWithKey,
  MARK_RENDER_MAP,
  type MarkTreeSegment,
  mergeAttributes,
  NODE_RENDER_MAP,
  normalizeInput,
  processAttrs,
  resolveAttributes,
  resolveOverride,
} from '@localess/richtext';
import React, { type AllHTMLAttributes, type ComponentType, type ReactNode } from 'react';

import { resolveAsset } from './client.js';

export { sanitizeUrl } from '@localess/richtext';

const REACT_ATTR_MAP = { class: 'className', colspan: 'colSpan', rowspan: 'rowSpan' } as const;

type ReactName<K> = K extends keyof typeof REACT_ATTR_MAP ? (typeof REACT_ATTR_MAP)[K] : K;

type ReactProps<T> = { [K in keyof T as ReactName<K>]: T[K] } & { children?: ReactNode };

/**
 * The props a custom component gets for each node and mark type. They are safe to spread onto an element.
 *
 * @example
 * ```tsx
 * function ExternalLink({ children, ...props }: LocalessReactRichTextComponentProps['link']) {
 *   return <a {...props} className="link">{children}</a>;
 * }
 * ```
 */
export type LocalessReactRichTextComponentProps = {
  [K in keyof LocalessRichTextComponentProps]: ReactProps<LocalessRichTextComponentProps[K]>;
};

type KnownComponents = { [K in keyof LocalessReactRichTextComponentProps]?: ComponentType<LocalessReactRichTextComponentProps[K]> };

/**
 * Override map: node/mark type → React component. `h1` to `h6` replace one heading level, before `heading`. A type the model does not have is allowed; its component
 * gets the stored attributes as `attrs`.
 */
export interface LocalessReactRichTextComponents extends KnownComponents {
  [type: string]: ComponentType<any> | undefined;
}

/** React's `AllHTMLAttributes` leaves out these attributes of an `<img>`. */
type ImageAttributes = { loading?: 'eager' | 'lazy'; decoding?: 'async' | 'auto' | 'sync'; fetchPriority?: 'high' | 'low' | 'auto' };

type AttributeValues = Omit<AllHTMLAttributes<HTMLElement>, 'children' | 'dangerouslySetInnerHTML'> &
  ImageAttributes & { class?: string } & {
    [name: `data-${string}`]: string | number | undefined;
  };

/**
 * Attributes to add to the default element of each node and mark type: an object, or a function of the
 * props a component of that type gets. A `className` (or `class`) is added to the editor's; any other value
 * replaces it, and `undefined` leaves the attribute out. A `codeBlock`'s go on its `<pre>`. A type with a
 * component in `components` ignores them.
 *
 * @example
 * ```tsx
 * <LocalessRichText
 *   content={data.body}
 *   attributes={{ link: { className: 'link' }, heading: ({ level }) => ({ className: `title-${level}` }) }}
 * />
 * ```
 */
export type LocalessReactRichTextAttributes = {
  [K in Exclude<keyof LocalessReactRichTextComponentProps, 'text'>]?:
    AttributeValues | ((props: Omit<LocalessReactRichTextComponentProps[K], 'children'>) => AttributeValues);
};

export interface LocalessReactRichTextOptions {
  /** Components that replace the default elements, per type. */
  components?: LocalessReactRichTextComponents;
  /** Attributes to add to the default elements, per type. */
  attributes?: LocalessReactRichTextAttributes;
  /** Builds the `src` of the images that show an asset. By default the asset's address in the space `defineLocaless` set up. */
  assetLink?: LocalessRichTextAssetLink;
}

interface Ctx {
  attributes?: LocalessReactRichTextAttributes;
  components?: LocalessReactRichTextComponents;
  warned: Set<string>;
}

/**
 * Renders a Localess rich text field to React nodes — no TipTap, no browser
 * APIs; safe in SPA, SSR, and React Server Components.
 *
 * @example
 * ```tsx
 * <article>{renderRichText(data.body)}</article>
 * ```
 */
export function renderRichText(content: LocalessRichTextInput, options: LocalessReactRichTextOptions = {}): ReactNode {
  const nodes = normalizeInput(content, { withKeys: true, assetLink: options.assetLink ?? resolveAsset });
  if (nodes.length === 0) return null;
  return renderNodes(nodes, { components: options.components, attributes: options.attributes, warned: new Set() });
}

function renderNodes(nodes: LocalessRichTextNodeWithKey[], ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = [];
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
      out.push(renderNode(node, ctx));
      i++;
    }
  }
  return out;
}

/** A `text` with a component of its own is not part of a run: the component applies its marks. */
function inRun(node: LocalessRichTextNodeWithKey, ctx: Ctx): boolean {
  return isInlineNode(node) && !(node.type === 'text' && ctx.components?.text);
}

function renderNode(node: LocalessRichTextNodeWithKey, ctx: Ctx): ReactNode {
  const key = node._key;
  const custom = resolveOverride<ComponentType<any>>(node, ctx.components)?.override;
  if (custom) {
    const props = componentProps(node, { attrMap: REACT_ATTR_MAP });
    const children = node.type === 'text' ? props.text : renderNodes(((node as any).content ?? []) as any, ctx);
    return React.createElement(custom, { key, ...props }, children.length > 0 ? children : undefined);
  }
  if (node.type === 'text') {
    return renderSegments(buildMarkTree([node]), ctx, key ?? 'text');
  }
  const spec = NODE_RENDER_MAP[node.type];
  if (spec === undefined) {
    warnUnknown(ctx, node.type);
    return null;
  }
  const children = renderNodes(((node as any).content ?? []) as any, ctx);
  if (spec === null) {
    return React.createElement(React.Fragment, { key }, children);
  }
  const attrs = processAttrs(node.type, (node as any).attrs, { attrMap: REACT_ATTR_MAP });
  const added = resolveAttributes(node, ctx.attributes, { attrMap: REACT_ATTR_MAP });
  if (spec.void) {
    return React.createElement(spec.tag!, { key, ...mergeAttributes(attrs, added, { attrMap: REACT_ATTR_MAP }) });
  }
  if (spec.children) {
    let inner: ReactNode = children;
    for (let i = spec.children.length - 1; i >= 0; i--) {
      const child = spec.children[i];
      inner = React.createElement(child.tag, child.content ? attrs : {}, inner);
    }
    return React.createElement(spec.tag!, { key, ...mergeAttributes({}, added, { attrMap: REACT_ATTR_MAP }) }, inner);
  }
  const tag = spec.resolve ? spec.resolve((node as any).attrs) : spec.tag!;
  return React.createElement(
    tag,
    { key, ...mergeAttributes(attrs, added, { attrMap: REACT_ATTR_MAP }) },
    children.length > 0 ? children : undefined
  );
}

function renderSegments(segments: MarkTreeSegment<LocalessRichTextNodeWithKey>[], ctx: Ctx, keyPrefix: string): ReactNode[] {
  return segments.map((segment, index) => {
    const key = `${keyPrefix}-${index}`;
    if (segment.kind === 'text') return segment.text;
    if (segment.kind === 'node') return renderNode(segment.node, ctx);
    const children = renderSegments(segment.children, ctx, key);
    const custom = resolveOverride<ComponentType<any>>(segment.mark, ctx.components)?.override;
    if (custom) {
      return React.createElement(custom, { key, ...componentProps(segment.mark, { attrMap: REACT_ATTR_MAP }) }, children);
    }
    const spec = MARK_RENDER_MAP[segment.mark.type];
    if (!spec) {
      warnUnknown(ctx, segment.mark.type);
      return React.createElement(React.Fragment, { key }, children);
    }
    const attrs = processAttrs(segment.mark.type, (segment.mark as any).attrs, { attrMap: REACT_ATTR_MAP });
    const added = resolveAttributes(segment.mark, ctx.attributes, { attrMap: REACT_ATTR_MAP });
    return React.createElement(spec.tag!, { key, ...mergeAttributes(attrs, added, { attrMap: REACT_ATTR_MAP }) }, children);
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

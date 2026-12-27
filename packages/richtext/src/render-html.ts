import { arrangeContent, arrangeInput } from './arrange-content.js';
import { isAttributeName } from './attribute-name.js';
import { mergeAttributes, processAttrs, resolveAttributes, resolveOverride, sanitizeElement } from './attrs.js';
import { escapeAttr, escapeHtml } from './escape.js';
import { isInlineNode } from './inline-nodes.js';
import { buildMarkTree, type MarkTreeSegment } from './marks.js';
import type {
  LocalessRichTextAssetLink,
  LocalessRichTextAttributes,
  LocalessRichTextInput,
  LocalessRichTextNode,
  LocalessRichTextRenderers,
} from './model.js';
import { MARK_RENDER_MAP, NODE_RENDER_MAP } from './render-map.js';
import { warnUnknown } from './warn-unknown.js';

export interface LocalessRichTextHtmlOptions {
  /** Per-type overrides. A custom renderer receives pre-rendered `children` and a loop-safe `context`. */
  renderers?: LocalessRichTextRenderers<string>;
  /** Attributes to add to the default elements, per type. */
  attributes?: LocalessRichTextAttributes;
  /** Builds the `src` of the images that show an asset, e.g. `client.assetLink`. Without it they render as their `alt` text. */
  assetLink?: LocalessRichTextAssetLink;
}

interface Ctx extends LocalessRichTextHtmlOptions {
  warned: Set<string>;
}

/**
 * Renders Localess rich text JSON to an HTML string. Framework-neutral,
 * dependency-free, and byte-compatible with TipTap's `generateHTML`, except for
 * tables: they get a `<thead>`, and a cell with one paragraph no `<p>`.
 */
export function renderRichTextToHtml(input: LocalessRichTextInput, options: LocalessRichTextHtmlOptions = {}): string {
  const ctx: Ctx = { ...options, warned: new Set() };
  return renderNodes(arrangeInput(input, ctx), ctx);
}

function renderContent(node: LocalessRichTextNode, ctx: Ctx): string {
  return renderNodes(arrangeContent(node.type, (node as { content?: unknown }).content, ctx), ctx);
}

/** A `text` with a renderer of its own is not part of a run: the renderer applies its marks. */
function inRun(node: LocalessRichTextNode, ctx: Ctx): boolean {
  return isInlineNode(node) && !(node.type === 'text' && ctx.renderers?.text);
}

function renderNodes(nodes: LocalessRichTextNode[], ctx: Ctx): string {
  let result = '';
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    if (inRun(node, ctx)) {
      const run: LocalessRichTextNode[] = [];
      while (i < nodes.length && inRun(nodes[i], ctx)) {
        run.push(nodes[i]);
        i++;
      }
      result += renderSegments(buildMarkTree(run), ctx);
    } else {
      result += renderNode(node, ctx);
      i++;
    }
  }
  return result;
}

function renderNode(node: LocalessRichTextNode, ctx: Ctx): string {
  const custom = resolveOverride(node as any, ctx.renderers);
  if (custom) {
    const children = node.type === 'text' ? escapeHtml(textOf(node)) : renderContent(node, ctx);
    return custom.override({
      ...sanitizeElement(node as any),
      children,
      context: { renderers: { ...ctx.renderers, [custom.key]: undefined }, assetLink: ctx.assetLink },
    });
  }
  const spec = NODE_RENDER_MAP[node.type];
  if (spec === undefined) {
    warnUnknown(ctx.warned, node.type);
    return '';
  }
  if (spec === null) {
    return renderContent(node, ctx);
  }
  const attrs = processAttrs(node.type, (node as any).attrs);
  const added = resolveAttributes(node, ctx.attributes);
  if (spec.void) {
    return openTag(spec.tag!, mergeAttributes(attrs, added));
  }
  const children = renderContent(node, ctx);
  if (spec.children) {
    let inner = children;
    for (let i = spec.children.length - 1; i >= 0; i--) {
      const child = spec.children[i];
      inner = wrapTag(child.tag, child.content ? attrs : {}, inner);
    }
    return wrapTag(spec.tag!, mergeAttributes({}, added), inner);
  }
  const tag = spec.resolve ? spec.resolve((node as any).attrs) : spec.tag!;
  return wrapTag(tag, mergeAttributes(attrs, added), children);
}

function renderSegments(segments: MarkTreeSegment<LocalessRichTextNode>[], ctx: Ctx): string {
  let out = '';
  for (const segment of segments) {
    if (segment.kind === 'text') {
      out += escapeHtml(segment.text);
      continue;
    }
    if (segment.kind === 'node') {
      out += renderNode(segment.node, ctx);
      continue;
    }
    const children = renderSegments(segment.children, ctx);
    const custom = resolveOverride(segment.mark, ctx.renderers);
    if (custom) {
      out += custom.override({
        ...sanitizeElement(segment.mark as any),
        children,
        context: { renderers: ctx.renderers, assetLink: ctx.assetLink },
      });
      continue;
    }
    const spec = MARK_RENDER_MAP[segment.mark.type];
    if (!spec) {
      warnUnknown(ctx.warned, segment.mark.type);
      out += children;
      continue;
    }
    const attrs = processAttrs(segment.mark.type, (segment.mark as any).attrs);
    out += wrapTag(spec.tag!, mergeAttributes(attrs, resolveAttributes(segment.mark, ctx.attributes)), children);
  }
  return out;
}

function textOf(node: LocalessRichTextNode): string {
  const { text } = node as { text?: unknown };
  return typeof text === 'string' ? text : '';
}

function openTag(tag: string, attrs: Record<string, any>): string {
  let open = `<${tag}`;
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || !isAttributeName(name)) continue;
    open += ` ${name}="${escapeAttr(String(value))}"`;
  }
  return `${open}>`;
}

function wrapTag(tag: string, attrs: Record<string, any>, children: string): string {
  return `${openTag(tag, attrs)}${children}</${tag}>`;
}

import { isAttributeName } from './attribute-name.js';
import { mergeAttributes, processAttrs, resolveAttributes, resolveOverride, sanitizeElement } from './attrs.js';
import { escapeAttr, escapeHtml } from './escape.js';
import { buildMarkTree, type MarkTreeSegment } from './marks.js';
import type {
  LocalessRichTextAttributes,
  LocalessRichTextInput,
  LocalessRichTextMark,
  LocalessRichTextNode,
  LocalessRichTextRenderers,
} from './model.js';
import { normalizeInput } from './normalize.js';
import { MARK_RENDER_MAP, NODE_RENDER_MAP } from './render-map.js';
import { warnUnknown } from './warn-unknown.js';

export interface LocalessRichTextHtmlOptions {
  /** Per-type overrides. A custom renderer receives pre-rendered `children` and a loop-safe `context`. */
  renderers?: LocalessRichTextRenderers<string>;
  /** Attributes to add to the default elements, per type. */
  attributes?: LocalessRichTextAttributes;
}

interface Ctx {
  attributes?: LocalessRichTextAttributes;
  renderers?: LocalessRichTextRenderers<string>;
  warned: Set<string>;
}

/**
 * Renders Localess rich text JSON to an HTML string. Framework-neutral,
 * dependency-free, and byte-compatible with TipTap's `generateHTML` for the
 * node set the Localess Studio editor produces.
 */
export function renderRichTextToHtml(input: LocalessRichTextInput, options: LocalessRichTextHtmlOptions = {}): string {
  return renderNodes(normalizeInput(input), { renderers: options.renderers, attributes: options.attributes, warned: new Set() });
}

function renderNodes(input: unknown, ctx: Ctx): string {
  const nodes = Array.isArray(input) ? input.filter(isNode) : [];
  let result = '';
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    if (node.type === 'text' && !ctx.renderers?.text) {
      const run: Array<{ text: string; marks?: LocalessRichTextMark[] }> = [];
      while (i < nodes.length && nodes[i].type === 'text') {
        run.push(nodes[i] as any);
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
    const children = node.type === 'text' ? escapeHtml(textOf(node)) : renderNodes((node as any).content, ctx);
    return custom.override({
      ...sanitizeElement(node as any),
      children,
      context: { renderers: { ...ctx.renderers, [custom.key]: undefined } },
    });
  }
  if (node.type === 'text') {
    return renderSegments(buildMarkTree([node as any]), ctx);
  }
  const spec = NODE_RENDER_MAP[node.type];
  if (spec === undefined) {
    warnUnknown(ctx.warned, node.type);
    return '';
  }
  if (spec === null) {
    return renderNodes((node as any).content, ctx);
  }
  const attrs = processAttrs(node.type, (node as any).attrs);
  const added = resolveAttributes(node, ctx.attributes);
  if (spec.void) {
    return openTag(spec.tag!, mergeAttributes(attrs, added));
  }
  const children = renderNodes((node as any).content, ctx);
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

function renderSegments(segments: MarkTreeSegment[], ctx: Ctx): string {
  let out = '';
  for (const segment of segments) {
    if (segment.kind === 'text') {
      out += escapeHtml(segment.text);
      continue;
    }
    const children = renderSegments(segment.children, ctx);
    const custom = resolveOverride(segment.mark, ctx.renderers);
    if (custom) {
      out += custom.override({ ...sanitizeElement(segment.mark as any), children, context: { renderers: ctx.renderers } });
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

function isNode(value: unknown): value is LocalessRichTextNode {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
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

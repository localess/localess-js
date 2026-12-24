import { assetOf } from './asset-of.js';
import { sanitizeUrl } from './escape.js';
import { MARK_RENDER_MAP, NODE_RENDER_MAP, resolveHeadingTag } from './render-map.js';
import { usableMarks } from './usable-marks.js';

const ALIGNMENTS = ['left', 'center', 'right'];

/** The attribute of a node or mark that holds a URL. */
const URL_ATTRIBUTES: Record<string, string | undefined> = { link: 'href', image: 'src' };

export interface ProcessAttrsOptions {
  /** Per-framework attribute renames, e.g. `{ class: 'className' }` for React. */
  attrMap?: Record<string, string>;
}

/**
 * Normalizes a node/mark's stored attrs into the attributes to emit, in the
 * order TipTap's `generateHTML` emits them (parity-tested — adjust order here
 * and in the fixtures together if the parity test disagrees).
 */
export function processAttrs(type: string, attrs: Record<string, any> | undefined, options: ProcessAttrsOptions = {}): Record<string, any> {
  const out: Record<string, any> = {};
  const name = (key: string) => options.attrMap?.[key] ?? key;
  const put = (key: string, value: any) => {
    if (value === null || value === undefined || value === '') return;
    out[name(key)] = value;
  };
  if (!attrs) return out;

  switch (type) {
    case 'orderedList':
      if (attrs.start !== null && attrs.start !== undefined && attrs.start !== 1) put('start', attrs.start);
      break;
    case 'codeBlock':
      if (attrs.language) put('class', `language-${attrs.language}`);
      break;
    case 'link':
      put('target', attrs.target);
      put('rel', attrs.rel);
      out[name('href')] = sanitizeUrl(String(attrs.href ?? ''));
      put('class', attrs.class);
      break;
    case 'image':
      out[name('src')] = sanitizeUrl(String(attrs.src ?? ''));
      out[name('alt')] = String(attrs.alt ?? '');
      put('title', attrs.title);
      break;
    case 'tableHeader':
    case 'tableCell':
      if (attrs.colspan > 1) put('colspan', Number(attrs.colspan));
      if (attrs.rowspan > 1) put('rowspan', Number(attrs.rowspan));
      if (ALIGNMENTS.includes(attrs.align)) put('align', attrs.align);
      break;
    default:
      break;
  }
  return out;
}

/**
 * Returns the node/mark a custom string renderer receives: for `link` and `image`, a copy whose `href` or
 * `src` has passed {@link sanitizeUrl}; for a node with `marks`, a copy whose links have, without the ones that have no
 * usable `href`; every other element is returned unchanged. Custom renderers never see a raw URL.
 */
export function sanitizeElement<T extends { type: string; attrs?: Record<string, any> | null; marks?: unknown }>(element: T): T {
  if (element.marks !== undefined) {
    return { ...element, marks: usableMarks(element.marks).map(mark => sanitizeElement(mark as { type: string })) };
  }
  const url = URL_ATTRIBUTES[element.type];
  if (!url || !element.attrs || element.attrs[url] === null || element.attrs[url] === undefined) return element;
  return { ...element, attrs: { ...element.attrs, [url]: sanitizeUrl(String(element.attrs[url])) } };
}

/**
 * Returns the props a component renderer receives for a node or mark, without its children
 * ({@link LocalessRichTextComponentProps}). A known type gets a fixed set of flat props, never what else
 * the content holds, so they are safe to spread onto an element. A type the model does not have gets its
 * stored attributes as one `attrs` object.
 */
export function componentProps(
  element: { type: string; attrs?: Record<string, any> | null; content?: unknown; text?: unknown; marks?: unknown },
  options: ProcessAttrsOptions = {}
): Record<string, any> {
  const { type } = element;
  const attrs = element.attrs ?? undefined;
  switch (type) {
    case 'heading':
      return { level: Number(resolveHeadingTag(attrs).slice(1)), text: plainText(element) };
    case 'codeBlock':
      return { ...(attrs?.language ? { language: attrs.language } : {}), text: plainText(element) };
    case 'text': {
      const marks = sanitizeElement(element).marks;
      return { text: plainText(element), ...(marks ? { marks } : {}) };
    }
    case 'image': {
      const asset = assetOf(attrs);
      return { ...processAttrs(type, attrs, options), ...(asset ? { asset } : {}) };
    }
    default:
      return type in NODE_RENDER_MAP || type in MARK_RENDER_MAP ? processAttrs(type, attrs, options) : attrs ? { attrs } : {};
  }
}

/**
 * Returns the attributes an app's `attributes` option adds to the default element of a node or mark
 * ({@link LocalessRichTextAttributes}), renamed by `attrMap`: one object per entry that applies, for a
 * renderer to merge in order over {@link processAttrs} (see {@link mergeAttributes}). A heading takes those of
 * `heading`, then those of its level. An empty class is dropped, and a link's `href` and an
 * image's `src` have passed {@link sanitizeUrl}.
 */
export function resolveAttributes(
  element: Parameters<typeof componentProps>[0],
  attributes: object | undefined,
  options: ProcessAttrsOptions = {}
): Record<string, any>[] {
  const className = options.attrMap?.class ?? 'class';
  const keys = element.type === 'heading' ? ['heading', resolveHeadingTag(element.attrs ?? undefined)] : [element.type];
  return keys.flatMap(key => {
    const entry = (attributes as Record<string, unknown> | undefined)?.[key];
    const values = typeof entry === 'function' ? entry(componentProps(element, options)) : entry;
    if (!values) return [];
    const out: Record<string, any> = {};
    for (const [attribute, value] of Object.entries(values)) {
      const name = options.attrMap?.[attribute] ?? attribute;
      if (name === className && !value) continue;
      out[name] = name === URL_ATTRIBUTES[element.type] ? sanitizeUrl(String(value ?? '')) || null : value;
    }
    return [out];
  });
}

/** Merges what {@link resolveAttributes} returned over an element's own attributes: classes are joined, any other value replaces. */
export function mergeAttributes(
  attrs: Record<string, any>,
  added: Record<string, any>[],
  options: ProcessAttrsOptions = {}
): Record<string, any> {
  const className = options.attrMap?.class ?? 'class';
  return added.reduce((merged, values) => {
    const both = merged[className] && values[className];
    return { ...merged, ...values, ...(both ? { [className]: `${merged[className]} ${values[className]}` } : {}) };
  }, attrs);
}

/**
 * Finds an app's override for a node or mark: the entry of its type, or for a heading the one of its level
 * (`h1` to `h6`) before `heading`. Returns the key it was found under with it.
 */
export function resolveOverride<T>(
  element: { type: string; attrs?: Record<string, any> | null },
  overrides: Record<string, T | undefined> | undefined
): { key: string; override: T } | undefined {
  if (!overrides) return undefined;
  const keys = element.type === 'heading' ? [resolveHeadingTag(element.attrs ?? undefined), 'heading'] : [element.type];
  for (const key of keys) {
    const override = Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : undefined;
    if (override) return { key, override };
  }
  return undefined;
}

function plainText(element: { type?: unknown; text?: unknown; content?: unknown }): string {
  if (typeof element.text === 'string') return element.text;
  if (element.type === 'hardBreak') return ' ';
  if (!Array.isArray(element.content)) return '';
  return element.content.map(child => (typeof child === 'object' && child !== null ? plainText(child) : '')).join('');
}

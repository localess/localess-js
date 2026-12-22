import {
  escapeHtml,
  type LocalessRichTextAssetLink,
  type LocalessRichTextAttributes,
  type LocalessRichTextInput,
  type LocalessRichTextRenderers,
  renderRichTextToHtml,
} from '@localess/richtext';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

import type { RichTextPage } from './mock-server/fixtures/schemas.mts';
import { space } from './mock-server/fixtures/space.mts';

const MOCK_PORT = 4400;

type Attrs = Record<string, string | number | null | undefined>;

function voidTag(name: string, attrs: Attrs): string {
  const written = Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => ` ${key}="${value}"`);
  return `<${name}${written.join('')}>`;
}

function tag(name: string, attrs: Attrs, content: string): string {
  return `${voidTag(name, attrs)}${content}</${name}>`;
}

function replaced(name: string, type: string, className?: string): LocalessRichTextRenderers<string>[string] {
  return ({ children }) => tag(name, { 'data-override': type, class: className }, children ?? '');
}

/** What the playgrounds' `everyElement` renders: a component for every node and mark but `text`. */
const everyElement: LocalessRichTextRenderers<string> = {
  paragraph: replaced('p', 'paragraph', 'leading-loose'),
  h1: replaced('h1', 'h1', 'text-center'),
  heading: ({ attrs, children }) => tag(`h${attrs?.level}`, { 'data-override': 'heading', class: 'text-teal-600' }, children ?? ''),
  bulletList: replaced('ul', 'bulletList', 'marker:text-teal-600'),
  orderedList: ({ attrs, children }) =>
    tag(
      'ol',
      { 'data-override': 'orderedList', start: attrs?.start === 1 ? undefined : attrs?.start, class: 'list-[upper-roman]' },
      children ?? ''
    ),
  listItem: replaced('li', 'listItem', 'pl-2'),
  codeBlock: ({ attrs, children }) =>
    tag('pre', { 'data-override': 'codeBlock', 'data-language': attrs?.language }, `<code>${children ?? ''}</code>`),
  blockquote: replaced('aside', 'blockquote', 'border-l-4 border-teal-500 pl-4'),
  horizontalRule: () => tag('div', { 'data-override': 'horizontalRule', role: 'separator', class: 'text-center' }, '* * *'),
  table: replaced('table', 'table', 'w-full text-left'),
  tableRow: replaced('tr', 'tableRow', 'border-b border-teal-500'),
  tableHeader: ({ attrs, children }) =>
    tag('th', { 'data-override': 'tableHeader', align: attrs?.align, scope: 'col', class: 'text-teal-600' }, children ?? ''),
  tableCell: ({ attrs, children }) => tag('td', { 'data-override': 'tableCell', align: attrs?.align, class: 'py-1' }, children ?? ''),
  image: ({ attrs }) =>
    voidTag('img', {
      'data-override': 'image',
      src: attrs?.src,
      alt: attrs?.alt ?? '',
      title: attrs?.title,
      loading: 'lazy',
      class: 'rounded',
    }),
  hardBreak: () => voidTag('br', { 'data-override': 'hardBreak' }),
  bold: replaced('b', 'bold'),
  italic: replaced('i', 'italic'),
  strike: replaced('del', 'strike'),
  underline: replaced('ins', 'underline'),
  code: replaced('kbd', 'code'),
  link: ({ attrs, children }) =>
    tag(
      'a',
      { 'data-override': 'link', href: attrs?.href, target: attrs?.target, rel: attrs?.rel, class: 'font-semibold' },
      children ?? ''
    ),
};

/** The playgrounds' `everyAttribute`: attributes on every default element. */
const everyAttribute: LocalessRichTextAttributes = {
  paragraph: { class: 'leading-loose' },
  heading: ({ text }) => ({ title: text }),
  h1: { class: 'text-center' },
  h2: { class: 'underline' },
  h3: { class: 'italic' },
  h4: { class: 'uppercase' },
  h5: { class: 'tracking-widest' },
  h6: { class: 'text-sm' },
  bulletList: { class: 'marker:text-teal-600' },
  orderedList: ({ start }) => ({ type: start ? 'A' : 'a' }),
  listItem: { class: 'pl-2' },
  codeBlock: ({ language }) => ({ 'data-language': language ?? 'text' }),
  blockquote: { class: 'border-teal-500' },
  horizontalRule: { class: 'border-dashed' },
  table: { class: 'w-full' },
  tableRow: { class: 'border-b' },
  tableHeader: { scope: 'col' },
  tableCell: ({ align }) => ({ 'data-align': align ?? 'left' }),
  image: ({ alt }) => ({ loading: 'lazy', 'data-alt': alt }),
  hardBreak: { class: 'select-none' },
  bold: { class: 'text-teal-600' },
  italic: { class: 'font-serif' },
  strike: { title: 'No longer valid' },
  underline: { class: 'decoration-wavy' },
  code: { translate: 'no' },
  link: ({ href }) => ({ class: 'font-semibold', title: href, target: undefined }),
};

const MARK_CLASSES: Record<string, string> = {
  bold: 'font-bold',
  italic: 'italic',
  strike: 'line-through',
  underline: 'underline',
  code: 'font-mono',
  link: 'text-teal-600',
};

/** What the playgrounds' `TextRun` renders: a text with a class per mark, a link without a usable `href` having none. */
const textRun: LocalessRichTextRenderers<string> = {
  text: ({ text, marks }) => {
    const classes = (marks ?? []).filter(mark => mark.type !== 'link' || mark.attrs?.href).map(mark => MARK_CLASSES[mark.type]);
    return tag('span', { 'data-override': 'text', class: classes.join(' ') || undefined }, escapeHtml(text ?? ''));
  },
};

/** The start of the address of an asset on the mock. */
export const ASSET_BASE = `http://127.0.0.1:${MOCK_PORT}/api/cdn/v1/spaces/${space.id}/assets/`;

/** The address of a rich text image's asset, as every framework package gives it without an `assetLink` of the app. */
export const assetLink: LocalessRichTextAssetLink = asset => `${ASSET_BASE}${asset.uri}`;

/** The page's renderings of each field, by the name they start `data-e2e` with, `site` (`SiteRichText`) aside. */
const VARIANTS: Record<string, Parameters<typeof renderRichTextToHtml>[1]> = {
  default: {},
  replaced: { renderers: everyElement },
  attributes: { attributes: everyAttribute },
  text: { renderers: textRun },
};

/** The HTML each rendering of the `rich-text` page must hold, by its `data-e2e`, as `renderRichTextToHtml` gives it. */
export function richTextVariants(data: Pick<RichTextPage, 'richtext' | 'markdown'>): Record<string, string> {
  const fields: Record<string, LocalessRichTextInput> = { richtext: data.richtext, markdown: parseMarkdownToRichText(data.markdown).doc };
  return Object.fromEntries(
    Object.entries(VARIANTS).flatMap(([name, options]) =>
      Object.entries(fields).map(([field, content]) => [`${name}-${field}`, renderRichTextToHtml(content, { ...options, assetLink })])
    )
  );
}

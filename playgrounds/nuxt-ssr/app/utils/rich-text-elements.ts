import type { LocalessRichTextComponentProps, LocalessVueRichTextComponents } from '@localess/vue';
import { type FunctionalComponent, h } from 'vue';

import { markClasses } from '#shared/utils/rich-text';

type Element<K extends keyof LocalessRichTextComponentProps> = FunctionalComponent<LocalessRichTextComponentProps[K]>;

const OrderedList: Element<'orderedList'> = ({ start }, { slots }) =>
  h('ol', { 'data-override': 'orderedList', start, class: 'list-[upper-roman]' }, slots.default?.());

const Heading: Element<'heading'> = ({ level }, { slots }) =>
  h(`h${level}`, { 'data-override': 'heading', class: 'text-teal-600' }, slots.default?.());

const CodeBlock: Element<'codeBlock'> = ({ language }, { slots }) =>
  h('pre', { 'data-override': 'codeBlock', 'data-language': language }, h('code', slots.default?.()));

const TableHeader: Element<'tableHeader'> = ({ align, colspan, rowspan }, { slots }) =>
  h('th', { 'data-override': 'tableHeader', align, colspan, rowspan, scope: 'col', class: 'text-teal-600' }, slots.default?.());

const TableCell: Element<'tableCell'> = ({ align, colspan, rowspan }, { slots }) =>
  h('td', { 'data-override': 'tableCell', align, colspan, rowspan, class: 'py-1' }, slots.default?.());

const Image: Element<'image'> = ({ src, alt, title }) =>
  h('img', { 'data-override': 'image', src, alt, title, loading: 'lazy', class: 'rounded' });

const Link: Element<'link'> = ({ href, target, rel }, { slots }) =>
  h('a', { 'data-override': 'link', href, target, rel, class: 'font-semibold' }, slots.default?.());

/** A component for every node and mark: `h1` has its own, and `heading` takes the other levels. */
export const everyElement: LocalessVueRichTextComponents = {
  paragraph: (_, { slots }) => h('p', { 'data-override': 'paragraph', class: 'leading-loose' }, slots.default?.()),
  h1: (_, { slots }) => h('h1', { 'data-override': 'h1', class: 'text-center' }, slots.default?.()),
  heading: Heading,
  bulletList: (_, { slots }) => h('ul', { 'data-override': 'bulletList', class: 'marker:text-teal-600' }, slots.default?.()),
  orderedList: OrderedList,
  listItem: (_, { slots }) => h('li', { 'data-override': 'listItem', class: 'pl-2' }, slots.default?.()),
  codeBlock: CodeBlock,
  blockquote: (_, { slots }) =>
    h('aside', { 'data-override': 'blockquote', class: 'border-l-4 border-teal-500 pl-4' }, slots.default?.()),
  horizontalRule: () => h('div', { 'data-override': 'horizontalRule', role: 'separator', class: 'text-center' }, '* * *'),
  table: (_, { slots }) => h('table', { 'data-override': 'table', class: 'w-full text-left' }, slots.default?.()),
  tableRow: (_, { slots }) => h('tr', { 'data-override': 'tableRow', class: 'border-b border-teal-500' }, slots.default?.()),
  tableHeader: TableHeader,
  tableCell: TableCell,
  image: Image,
  hardBreak: () => h('br', { 'data-override': 'hardBreak' }),
  bold: (_, { slots }) => h('b', { 'data-override': 'bold' }, slots.default?.()),
  italic: (_, { slots }) => h('i', { 'data-override': 'italic' }, slots.default?.()),
  strike: (_, { slots }) => h('del', { 'data-override': 'strike' }, slots.default?.()),
  underline: (_, { slots }) => h('ins', { 'data-override': 'underline' }, slots.default?.()),
  code: (_, { slots }) => h('kbd', { 'data-override': 'code' }, slots.default?.()),
  link: Link,
};

/** Replaces `text`, which stands for its marks too: the components and attributes of `bold`, `link`… no longer apply. */
export const TextRun: Element<'text'> = ({ text, marks }) => h('span', { 'data-override': 'text', class: markClasses(marks) }, text);

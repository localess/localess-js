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
  bold: (_, { slots }) => h('b', { 'data-override': 'bold' }, slots.default?.()),
  italic: (_, { slots }) => h('i', { 'data-override': 'italic' }, slots.default?.()),
  strike: (_, { slots }) => h('del', { 'data-override': 'strike' }, slots.default?.()),
  underline: (_, { slots }) => h('ins', { 'data-override': 'underline' }, slots.default?.()),
  code: (_, { slots }) => h('kbd', { 'data-override': 'code' }, slots.default?.()),
  link: Link,
};

/** Replaces `text`, which stands for its marks too: the components and attributes of `bold`, `link`… no longer apply. */
export const TextRun: Element<'text'> = ({ text, marks }) => h('span', { 'data-override': 'text', class: markClasses(marks) }, text);

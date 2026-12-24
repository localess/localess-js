import type { LocalessReactRichTextAttributes } from '@localess/react';
import { everyElement, TextRun } from './every-element';

/** Attributes added to every default element: an object, or a function of the element's props. A heading takes its level's too. */
const everyAttribute: LocalessReactRichTextAttributes = {
  paragraph: { className: 'leading-loose' },
  heading: ({ text }) => ({ title: text }),
  h1: { className: 'text-center' },
  h2: { className: 'underline' },
  h3: { className: 'italic' },
  h4: { className: 'uppercase' },
  h5: { className: 'tracking-widest' },
  h6: { className: 'text-sm' },
  bulletList: { className: 'marker:text-teal-600' },
  orderedList: ({ start }) => ({ type: start ? 'A' : 'a' }),
  listItem: { className: 'pl-2' },
  codeBlock: ({ language }) => ({ 'data-language': language ?? 'text' }),
  blockquote: { className: 'border-teal-500' },
  horizontalRule: { className: 'border-dashed' },
  table: { className: 'w-full' },
  tableRow: { className: 'border-b' },
  tableHeader: { scope: 'col' },
  tableCell: ({ align }) => ({ 'data-align': align ?? 'left' }),
  image: ({ alt }) => ({ loading: 'lazy', 'data-alt': alt }),
  hardBreak: { className: 'select-none' },
  bold: { className: 'text-teal-600' },
  italic: { className: 'font-serif' },
  strike: { title: 'No longer valid' },
  underline: { className: 'decoration-wavy' },
  code: { translate: 'no' },
  link: ({ href }) => ({ className: 'font-semibold', title: href, target: undefined }),
};

/** The ways the page renders its rich text and markdown, besides `SiteRichText`. */
export const VARIANTS = [
  { name: 'default', title: 'Default elements' },
  { name: 'replaced', title: 'Every element replaced', components: everyElement },
  { name: 'attributes', title: 'Every element with attributes', attributes: everyAttribute },
  { name: 'text', title: 'Text replaced', components: { text: TextRun } },
];

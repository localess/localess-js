import type { LocalessSvelteRichTextAttributes } from '@localess/svelte';
import { everyElement, TextRun } from './every-element.js';

/** Attributes added to every default element: an object, or a function of the element's props. A heading takes its level's too. */
const everyAttribute: LocalessSvelteRichTextAttributes = {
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

/** The ways the page renders its rich text and markdown, besides `SiteRichText`. */
export const VARIANTS = [
  { name: 'default', title: 'Default elements' },
  { name: 'replaced', title: 'Every element replaced', components: everyElement },
  { name: 'attributes', title: 'Every element with attributes', attributes: everyAttribute },
  { name: 'text', title: 'Text replaced', components: { text: TextRun } },
];

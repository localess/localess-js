import type { LocalessSvelteRichTextComponents } from '@localess/svelte';

import Blockquote from './elements/Blockquote.svelte';
import Bold from './elements/Bold.svelte';
import BulletList from './elements/BulletList.svelte';
import Code from './elements/Code.svelte';
import CodeBlock from './elements/CodeBlock.svelte';
import HardBreak from './elements/HardBreak.svelte';
import Heading from './elements/Heading.svelte';
import HorizontalRule from './elements/HorizontalRule.svelte';
import Image from './elements/Image.svelte';
import Italic from './elements/Italic.svelte';
import Link from './elements/Link.svelte';
import ListItem from './elements/ListItem.svelte';
import OrderedList from './elements/OrderedList.svelte';
import Paragraph from './elements/Paragraph.svelte';
import Strike from './elements/Strike.svelte';
import Table from './elements/Table.svelte';
import TableCell from './elements/TableCell.svelte';
import TableHeader from './elements/TableHeader.svelte';
import TableRow from './elements/TableRow.svelte';
import Title from './elements/Title.svelte';
import Underline from './elements/Underline.svelte';

export { default as TextRun } from './elements/TextRun.svelte';

/** A component for every node and mark: `h1` has its own, and `heading` takes the other levels. */
export const everyElement: LocalessSvelteRichTextComponents = {
  paragraph: Paragraph,
  h1: Title,
  heading: Heading,
  bulletList: BulletList,
  orderedList: OrderedList,
  listItem: ListItem,
  codeBlock: CodeBlock,
  blockquote: Blockquote,
  horizontalRule: HorizontalRule,
  table: Table,
  tableRow: TableRow,
  tableHeader: TableHeader,
  tableCell: TableCell,
  image: Image,
  hardBreak: HardBreak,
  bold: Bold,
  italic: Italic,
  strike: Strike,
  underline: Underline,
  code: Code,
  link: Link,
};

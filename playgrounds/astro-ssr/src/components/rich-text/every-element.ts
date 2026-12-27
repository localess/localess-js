import type { LocalessAstroRichTextComponents } from '@localess/astro';

import Blockquote from './elements/Blockquote.astro';
import Bold from './elements/Bold.astro';
import BulletList from './elements/BulletList.astro';
import Code from './elements/Code.astro';
import CodeBlock from './elements/CodeBlock.astro';
import HardBreak from './elements/HardBreak.astro';
import Heading from './elements/Heading.astro';
import HorizontalRule from './elements/HorizontalRule.astro';
import Image from './elements/Image.astro';
import Italic from './elements/Italic.astro';
import Link from './elements/Link.astro';
import ListItem from './elements/ListItem.astro';
import OrderedList from './elements/OrderedList.astro';
import Paragraph from './elements/Paragraph.astro';
import Strike from './elements/Strike.astro';
import Table from './elements/Table.astro';
import TableCell from './elements/TableCell.astro';
import TableHeader from './elements/TableHeader.astro';
import TableRow from './elements/TableRow.astro';
import Title from './elements/Title.astro';
import Underline from './elements/Underline.astro';

export { default as TextRun } from './elements/TextRun.astro';

/** A component for every node and mark: `h1` has its own, and `heading` takes the other levels. */
export const everyElement: LocalessAstroRichTextComponents = {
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

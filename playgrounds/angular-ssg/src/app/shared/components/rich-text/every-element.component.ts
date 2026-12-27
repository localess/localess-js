import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, Directive, input, type TemplateRef } from '@angular/core';
import type { LocalessAngularRichTextComponents, LocalessRichTextMark } from '@localess/angular';
import { markClasses } from '../../utils/rich-text';

/** What every element below has: its content, as a template. The selector of each decides the tag that is created. */
@Directive()
abstract class RichTextElement {
  readonly children = input.required<TemplateRef<unknown>>();
}

const CHILDREN = '<ng-container [ngTemplateOutlet]="children()" />';

@Component({
  selector: 'p[app-paragraph]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'paragraph', class: 'leading-loose' },
})
export class ParagraphElement extends RichTextElement {}

@Component({
  selector: 'h1[app-title]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'h1', class: 'text-center' },
})
export class TitleElement extends RichTextElement {}

/** One component for several tags, so its own element, `<app-heading>`, stays around the heading. */
@Component({
  selector: 'app-heading',
  imports: [NgTemplateOutlet],
  template: `
    @switch (level()) {
      @case (2) {
        <h2 data-override="heading" class="text-teal-600"><ng-container [ngTemplateOutlet]="children()" /></h2>
      }
      @case (3) {
        <h3 data-override="heading" class="text-teal-600"><ng-container [ngTemplateOutlet]="children()" /></h3>
      }
      @case (4) {
        <h4 data-override="heading" class="text-teal-600"><ng-container [ngTemplateOutlet]="children()" /></h4>
      }
      @case (5) {
        <h5 data-override="heading" class="text-teal-600"><ng-container [ngTemplateOutlet]="children()" /></h5>
      }
      @default {
        <h6 data-override="heading" class="text-teal-600"><ng-container [ngTemplateOutlet]="children()" /></h6>
      }
    }
  `,
})
export class HeadingElement extends RichTextElement {
  readonly level = input.required<number>();
}

@Component({
  selector: 'ul[app-bullet-list]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'bulletList', class: 'marker:text-teal-600' },
})
export class BulletListElement extends RichTextElement {}

@Component({
  selector: 'ol[app-ordered-list]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'orderedList', '[attr.start]': 'start()', class: 'list-[upper-roman]' },
})
export class OrderedListElement extends RichTextElement {
  readonly start = input<number>();
}

@Component({
  selector: 'li[app-list-item]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'listItem', class: 'pl-2' },
})
export class ListItemElement extends RichTextElement {}

@Component({
  selector: 'pre[app-code]',
  imports: [NgTemplateOutlet],
  template: '<code><ng-container [ngTemplateOutlet]="children()" /></code>',
  host: { 'data-override': 'codeBlock', '[attr.data-language]': 'language()' },
})
export class CodeBlockElement extends RichTextElement {
  readonly language = input<string>();
}

@Component({
  selector: 'aside[app-quote]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'blockquote', class: 'border-l-4 border-teal-500 pl-4' },
})
export class BlockquoteElement extends RichTextElement {}

@Component({
  selector: 'div[app-rule]',
  template: '* * *',
  host: { 'data-override': 'horizontalRule', role: 'separator', class: 'text-center' },
})
export class HorizontalRuleElement {}

@Component({
  selector: 'table[app-table]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'table', class: 'w-full text-left' },
})
export class TableElement extends RichTextElement {}

@Component({
  selector: 'tr[app-table-row]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: { 'data-override': 'tableRow', class: 'border-b border-teal-500' },
})
export class TableRowElement extends RichTextElement {}

@Component({
  selector: 'th[app-table-header]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: {
    'data-override': 'tableHeader',
    '[attr.align]': 'align()',
    '[attr.colspan]': 'colspan()',
    '[attr.rowspan]': 'rowspan()',
    scope: 'col',
    class: 'text-teal-600',
  },
})
export class TableHeaderElement extends RichTextElement {
  readonly align = input<string>();
  readonly colspan = input<number>();
  readonly rowspan = input<number>();
}

@Component({
  selector: 'td[app-table-cell]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: {
    'data-override': 'tableCell',
    '[attr.align]': 'align()',
    '[attr.colspan]': 'colspan()',
    '[attr.rowspan]': 'rowspan()',
    class: 'py-1',
  },
})
export class TableCellElement extends RichTextElement {
  readonly align = input<string>();
  readonly colspan = input<number>();
  readonly rowspan = input<number>();
}

@Component({
  selector: 'img[app-image]',
  template: '',
  host: {
    'data-override': 'image',
    loading: 'lazy',
    '[attr.src]': 'src()',
    '[attr.alt]': 'alt()',
    '[attr.title]': 'title()',
    class: 'rounded',
  },
})
export class ImageElement {
  readonly src = input.required<string>();
  readonly alt = input.required<string>();
  readonly title = input<string>();
}

@Component({
  selector: 'br[app-hard-break]',
  template: '',
  host: { 'data-override': 'hardBreak' },
})
export class HardBreakElement {}

@Component({ selector: 'b[app-bold]', imports: [NgTemplateOutlet], template: CHILDREN, host: { 'data-override': 'bold' } })
export class BoldElement extends RichTextElement {}

@Component({ selector: 'i[app-italic]', imports: [NgTemplateOutlet], template: CHILDREN, host: { 'data-override': 'italic' } })
export class ItalicElement extends RichTextElement {}

@Component({ selector: 'del[app-strike]', imports: [NgTemplateOutlet], template: CHILDREN, host: { 'data-override': 'strike' } })
export class StrikeElement extends RichTextElement {}

@Component({ selector: 'ins[app-underline]', imports: [NgTemplateOutlet], template: CHILDREN, host: { 'data-override': 'underline' } })
export class UnderlineElement extends RichTextElement {}

@Component({ selector: 'kbd[app-inline-code]', imports: [NgTemplateOutlet], template: CHILDREN, host: { 'data-override': 'code' } })
export class CodeElement extends RichTextElement {}

@Component({
  selector: 'a[app-link]',
  imports: [NgTemplateOutlet],
  template: CHILDREN,
  host: {
    'data-override': 'link',
    '[attr.href]': 'href()',
    '[attr.target]': 'target()',
    '[attr.rel]': 'rel()',
    class: 'font-semibold',
  },
})
export class LinkElement extends RichTextElement {
  readonly href = input.required<string>();
  readonly target = input<string>();
  readonly rel = input<string>();
}

/** A component for every node and mark: `h1` has its own, and `heading` takes the other levels. */
export const everyElement: LocalessAngularRichTextComponents = {
  paragraph: ParagraphElement,
  h1: TitleElement,
  heading: HeadingElement,
  bulletList: BulletListElement,
  orderedList: OrderedListElement,
  listItem: ListItemElement,
  codeBlock: CodeBlockElement,
  blockquote: BlockquoteElement,
  horizontalRule: HorizontalRuleElement,
  table: TableElement,
  tableRow: TableRowElement,
  tableHeader: TableHeaderElement,
  tableCell: TableCellElement,
  image: ImageElement,
  hardBreak: HardBreakElement,
  bold: BoldElement,
  italic: ItalicElement,
  strike: StrikeElement,
  underline: UnderlineElement,
  code: CodeElement,
  link: LinkElement,
};

/** Replaces `text`, which stands for its marks too: the components and attributes of `bold`, `link`… no longer apply. */
@Component({
  selector: 'span[app-text-run]',
  template: '{{ text() }}',
  host: { 'data-override': 'text', '[attr.class]': 'classes()' },
})
export class TextRun {
  readonly text = input.required<string>();
  readonly marks = input<LocalessRichTextMark[]>();
  readonly classes = computed(() => markClasses(this.marks()));
}

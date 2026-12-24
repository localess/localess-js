import { Component, input } from '@angular/core';
import type { LocalessAngularRichTextComponents, LocalessRichTextAttributes, LocalessRichTextInput } from '@localess/angular';
import { LocalessRichText } from '@localess/angular';
import { headingId } from '../../utils/rich-text';
import { CodeBlockComponent } from './code-block.component';
import { RichTextLinkComponent } from './rich-text-link.component';

/** Rich text as this site shows it, from a rich text field or parsed markdown: one place for its overrides. */
@Component({
  selector: 'app-site-rich-text',
  imports: [LocalessRichText],
  template: '<ll-rich-text [content]="content()" [components]="components" [attributes]="attributes" />',
})
export class SiteRichTextComponent {
  readonly content = input.required<LocalessRichTextInput>();

  /** What renders with a component of this app, instead of the default element. */
  readonly components: LocalessAngularRichTextComponents = {
    link: RichTextLinkComponent,
    codeBlock: CodeBlockComponent,
  };

  /** What keeps the default element, with attributes added. */
  readonly attributes: LocalessRichTextAttributes = {
    heading: ({ text }) => ({ id: headingId(text) }),
    h1: { class: 'text-teal-600 dark:text-teal-400' },
    blockquote: { class: 'border-teal-500' },
  };
}

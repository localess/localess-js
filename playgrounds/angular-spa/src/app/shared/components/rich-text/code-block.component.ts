import { NgTemplateOutlet } from '@angular/common';
import { Component, input, type TemplateRef } from '@angular/core';

/** A `codeBlock` with its language as a caption. A syntax highlighter would take a `text` input, the code as one string. */
@Component({
  selector: 'figure[app-code-block]',
  imports: [NgTemplateOutlet],
  template: `
    @if (language()) {
      <figcaption data-e2e="code-language">{{ language() }}</figcaption>
    }
    <pre><code><ng-container [ngTemplateOutlet]="children()" /></code></pre>
  `,
})
export class CodeBlockComponent {
  readonly language = input<string>();
  readonly children = input.required<TemplateRef<unknown>>();
}

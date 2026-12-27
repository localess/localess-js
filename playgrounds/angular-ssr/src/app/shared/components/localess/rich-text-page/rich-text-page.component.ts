import { Component, computed } from '@angular/core';
import { LocalessRichText, SchemaComponent } from '@localess/angular';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import { RichTextPage } from '../../../models/localess';
import { SiteRichTextComponent } from '../../rich-text/site-rich-text.component';
import { VARIANTS } from '../../rich-text/variants';

/** Serves `rich-text-page`: a rich text and a markdown field, with the default elements and with every way to change them. */
@Component({
  selector: 'app-rich-text-page',
  imports: [LocalessRichText, SiteRichTextComponent],
  template: `
    <main class="flex flex-col gap-12">
      @for (variant of VARIANTS; track variant.name) {
        <section>
          <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">{{ variant.title }}</h2>
          <div class="grid gap-8 md:grid-cols-2">
            <div data-ll-field="richtext" [attr.data-e2e]="variant.name + '-richtext'" [class]="PROSE">
              <ll-rich-text [content]="data().richtext" [components]="variant.components" [attributes]="variant.attributes" />
            </div>
            <div data-ll-field="markdown" [attr.data-e2e]="variant.name + '-markdown'" [class]="PROSE">
              <ll-rich-text [content]="markdown()" [components]="variant.components" [attributes]="variant.attributes" />
            </div>
          </div>
        </section>
      }
      <section>
        <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">This site's overrides</h2>
        <div class="grid gap-8 md:grid-cols-2">
          <div data-ll-field="richtext" data-e2e="site-richtext" [class]="PROSE">
            <app-site-rich-text [content]="data().richtext" />
          </div>
          <div data-ll-field="markdown" data-e2e="site-markdown" [class]="PROSE">
            <app-site-rich-text [content]="markdown()" />
          </div>
        </div>
      </section>
    </main>
  `,
})
export class RichTextPageComponent extends SchemaComponent<RichTextPage> {
  readonly VARIANTS = VARIANTS;
  readonly PROSE = 'prose min-w-0 max-w-none dark:prose-invert **:data-override:outline-1 **:data-override:outline-teal-500/40';
  readonly markdown = computed(() => parseMarkdownToRichText(this.data().markdown).doc);
}

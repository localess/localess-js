import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ContentAsset, ContentReference } from '@localess/angular';
import { LocalessComponentDirective, LocalessRichText, SchemaComponent } from '@localess/angular';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import { Fieldsi18n, Fieldsplain, Target } from '../../../models/localess';
import { isRouterPath, localeHref } from '../../../utils/route';
import { SiteRichTextComponent } from '../../rich-text/site-rich-text.component';

/** Serves `fieldsplain` and `fieldsi18n`: one field of every kind. */
@Component({
  selector: 'app-fields',
  imports: [LocalessComponentDirective, LocalessRichText, RouterLink, SiteRichTextComponent],
  template: `
    @let d = data();
    <main class="flex flex-col gap-2">
      <h1 data-ll-field="text" data-e2e="text">{{ d.text }}</h1>
      <p data-ll-field="textarea" data-e2e="textarea" class="whitespace-pre-line">{{ d.textarea }}</p>
      @if (d.richtext) {
        <div data-ll-field="richtext" class="prose dark:prose-invert">
          <ll-rich-text [content]="d.richtext" />
        </div>
      }
      <div data-e2e="markdown" class="prose dark:prose-invert">
        <ll-rich-text [content]="markdown()" />
      </div>
      <div data-e2e="custom-richtext" class="prose dark:prose-invert">
        <app-site-rich-text [content]="d.richtext" />
      </div>
      <div data-e2e="custom-markdown" class="prose dark:prose-invert">
        <app-site-rich-text [content]="markdown()" />
      </div>
      <p data-e2e="number">{{ d.number }}</p>
      <p data-e2e="color" [style.color]="d.color">{{ d.color }}</p>
      <time data-e2e="date" [attr.datetime]="d.date">{{ d.date }}</time>
      <time data-e2e="datetime" [attr.datetime]="d.datetime">{{ d.datetime }}</time>
      <p data-e2e="boolean">{{ d.boolean }}</p>
      <p data-e2e="option">{{ d.option }}</p>
      <p data-e2e="options">{{ d.options?.join(', ') }}</p>
      @let link = localeHref(findLink(d.link), d.link, locale());
      @if (isRouterPath(link)) {
        <a data-e2e="link" [routerLink]="link" [attr.target]="d.link?.target">{{ d.link?.type }}</a>
      } @else {
        <a data-e2e="link" [href]="link" [attr.target]="d.link?.target">{{ d.link?.type }}</a>
      }
      <p data-e2e="reference">{{ title(d.reference) }}</p>
      <ul>
        @for (item of d.references; track $index) {
          <li data-e2e="references">{{ title(item) }}</li>
        }
      </ul>
      @if (d.asset) {
        <figure>
          <img
            data-e2e="asset"
            [src]="assetUrl(d.asset)"
            [alt]="findAsset(d.asset)?.alt ?? ''"
            [attr.width]="findAsset(d.asset)?.width"
            [attr.height]="findAsset(d.asset)?.height"
          />
          <figcaption data-e2e="asset-name">{{ name(d.asset) }}</figcaption>
        </figure>
      }
      <ul>
        @for (item of d.assets; track $index) {
          <li data-e2e="assets">{{ name(item) }}</li>
        }
      </ul>
      <p data-e2e="locale">{{ locale() }}</p>
      @if (d.block) {
        <ng-container [llComponent]="d.block" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
      }
      @for (block of d.blocks; track block._id) {
        <ng-container [llComponent]="block" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
      }
    </main>
  `,
})
export class FieldsComponent extends SchemaComponent<Fieldsplain | Fieldsi18n> {
  readonly localeHref = localeHref;
  readonly isRouterPath = isRouterPath;
  readonly markdown = computed(() => parseMarkdownToRichText(this.data().markdown).doc);
  title(reference: ContentReference | undefined): string {
    return this.findReference<Target>(reference)?.data?.title ?? 'none';
  }

  name(asset: ContentAsset | undefined): string {
    return this.findAsset(asset)?.name ?? 'none';
  }
}

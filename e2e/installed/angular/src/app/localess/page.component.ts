import { Component } from '@angular/core';
import { type ContentData, ContentFieldDirective, type ContentRichText, LocalessRichText, SchemaComponent } from '@localess/angular';

type Page = ContentData & { _schema: 'Page'; title?: string; content?: ContentRichText };

@Component({
  selector: 'app-page',
  imports: [ContentFieldDirective, LocalessRichText],
  template: `
    <h1 data-ll-field="title">{{ data()?.title }}</h1>
    <ll-rich-text [content]="data()?.content" />
  `,
})
export class PageComponent extends SchemaComponent<Page> {}

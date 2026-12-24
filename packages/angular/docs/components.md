# Rendering content: `<ll-document>`, `[llComponent]`, `SchemaComponent`

A document's `data` is a tree of blocks; each block's `_schema` names the schema it was written with. `provideLocaless()`'s registry
(`docs/setup.md`) maps each schema to a component, and two building blocks render the tree with it:

|                                   | `<ll-document>` (`LocalessDocument`)        | `[llComponent]` (`LocalessComponentDirective`) |
| --------------------------------- | ------------------------------------------- | ---------------------------------------------- |
| Renders                           | a whole fetched document: `document().data` | one block                                      |
| Use it for                        | the page, in the routed component           | nested blocks, inside a schema component       |
| Live edits from the Visual Editor | applied, for its own document               | none of its own                                |

## `<ll-document [document]>`

```typescript
// src/app/slug.component.ts
import { Component, input } from '@angular/core';
import { Content, LocalessDocument } from '@localess/angular';
import type { Page } from '../../.localess/localess';

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `
    @if (content(); as content) {
      <ll-document [document]="content" />
    } @else {
      <p>Page not found</p>
    }
  `,
})
export class SlugComponent {
  readonly content = input<Content<Page>>(); // from the route resolver (docs/fetching.md)
}
```

It renders `document().data` through `[llComponent]` and passes the document's `links`, `references`, `assets` and `locale` down. With
`enableSync`, inside the Visual Editor, it applies the `input` and `change` events whose `documentId` is its `document().id`, so a page that
renders several documents (a page and a shared header) gets each document's own edits. A document without `data` renders a short message and
logs an error.

## `<ng-container [llComponent]>`

Renders the component registered for a block's `_schema`, in place: no wrapper element, so your CSS grid or flex layout sees the component
itself. Apply it to an `ng-container`, and loop a list field with `@for`:

```html
<ng-container [llComponent]="data().hero" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />

@for (item of data().body; track item._id) {
<ng-container [llComponent]="item" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
}
```

| Input                           | Type                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `llComponent`                   | `ContentData \| null \| undefined`; empty renders nothing                                    |
| `links`, `references`, `assets` | the document's maps (`docs/content-helpers.md`)                                              |
| `locale`                        | `Content.locale`, for formatting dates and numbers; set only on a component that declares it |

When a block changes but its `_schema` does not, the same component instance gets the new inputs, so its state survives edits. A lazily
registered component is loaded on first use and cached. A `_schema` with no component renders the fallback, nothing when the fallback is
`false`, or without one `<ll-missing-component>`, a message naming the schema ("No component for schema **teaser-card**. Register a
component for **teaser-card**."), which the resolver also logs as a console warning, once per schema. The message has the block's
`data-ll-id` and `data-ll-schema`, so an editor can select it.

## Writing a schema component: `SchemaComponent<T>`

Extend `SchemaComponent<T>`, with `T` the schema's generated type. The base class declares the inputs, and sets `data-ll-id` and
`data-ll-schema` on the host element from `data()`, so the Visual Editor can select the block:

| Input        | Type                      |
| ------------ | ------------------------- |
| `data`       | `T`, required             |
| `links`      | `Links \| undefined`      |
| `references` | `References \| undefined` |
| `assets`     | `Assets \| undefined`     |
| `locale`     | `string \| undefined`     |

```typescript
// src/app/hero.component.ts
import { Component } from '@angular/core';
import { AssetPipe, LocalessComponentDirective, SchemaComponent } from '@localess/angular';
import type { Hero } from '../../.localess/localess';

@Component({
  selector: 'app-hero',
  imports: [AssetPipe, LocalessComponentDirective],
  template: `
    <section>
      <h1 data-ll-field="title">{{ data().title }}</h1>
      @if (data().image?.uri) {
        <img [src]="data().image | llAsset: { w: 1200, f: 'webp' }" [alt]="findAsset(data().image)?.alt ?? ''" />
      }
      @if (data().cta; as cta) {
        <a [href]="findLink(cta)">Learn more</a>
      }
      @for (item of data().items; track item._id) {
        <ng-container [llComponent]="item" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
      }
    </section>
  `,
})
export class HeroComponent extends SchemaComponent<Hero> {}
```

The base class also has helpers that read its inputs (`docs/content-helpers.md`):

| Method                        | Returns                                                          |
| ----------------------------- | ---------------------------------------------------------------- |
| `findLink(link)`              | The href of a link field, from `links`; `'#'` for an empty field |
| `findReference<R>(reference)` | The referenced `Content<R>` from `references`, or `undefined`    |
| `findAsset(asset)`            | The asset's `AssetMetadata` from `assets`, or `undefined`        |
| `assetUrl(asset, params?)`    | The asset's URL, as `llAsset` builds it                          |

To render a schema component yourself, outside the registry, bind its inputs. `Content.data` is optional, so guard it:

```html
@if (content().data; as data) {
<app-hero [data]="data" [links]="content().links" [references]="content().references" [assets]="content().assets" />
}
```

## Editor attributes outside schema components

The Visual Editor selects a block by its `data-ll-id`, reads its schema from `data-ll-schema`, and selects a field by `data-ll-field`. A
schema component's host gets the first two from `SchemaComponent`. Elsewhere:

- **`[llContent]`** (`ContentDirective`) sets `data-ll-id` and `data-ll-schema` on its element from a block: `<div [llContent]="block">`.
- **`data-ll-field="title"`** marks a field inside a block, for field-level selection.

`ContentIdDirective`, `ContentSchemaDirective` and `ContentFieldDirective` are empty marker directives on the `data-ll-id`, `data-ll-schema`
and `data-ll-field` attributes. Nothing needs them: the editor reads the attributes themselves, which render with sync on or off and do
nothing outside the editor.

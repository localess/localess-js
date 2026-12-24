# Links, references, assets and rich text

Each has a form for templates and one for code. In a schema component, the `SchemaComponent` methods read the component's own `links`,
`references` and `assets` inputs (`docs/components.md`).

## Links: `findLink`, `llLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. Fetch with `resolveLink: true` and pass `links` down to every
nested block; without them every content link resolves to `/not-found`.

```html
<!-- in a schema component -->
<a [href]="findLink(data().link)" [attr.target]="data().link?.target">{{ data().label }}</a>

<!-- anywhere, with the llLink pipe (LinkPipe): the links map piped, the field as argument -->
<a [href]="content().links | llLink: data.link">Read more</a>
```

In code, `findLink(links, link)` takes the map first. An empty field gives `'#'`, whether left out (`undefined`) or stored by the editor
with no target (`uri: null`); to render no link for it, wrap the `<a>` in `@if (data().link?.uri)`.

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

Use `routerLink` for internal links if the app routes on the client.

### With the locale in the URL

The path has no locale prefix. When your URLs start with the locale, add it to content links only: a `url` link (`https://…`) and `'#'` stay
as they are.

```typescript
// src/app/locale-href.ts
import { findLink, type ContentLink, type Links } from '@localess/angular';

export function localeHref(links: Links | undefined, link: ContentLink | undefined, locale: string | undefined): string {
  const href = findLink(links, link);
  return locale && link?.type === 'content' && href !== '#' ? `/${locale}${href}` : href;
}
```

In a schema component, make it a member, `protected readonly localeHref = localeHref;`, and bind
`[href]="localeHref(links(), data().link, locale())"`. `locale` is the locale the page was served in.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true`, the referenced documents are in `references`. In a
schema component, `findReference<R>(reference)` returns one, or `undefined` when the field is empty or the document is not there; in code,
`findReference<R>(references, reference)`:

```html
@if (findReference(data().author); as author) {
<ng-container [llComponent]="author.data" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
}
```

References resolve one level deep: a referenced document's own references are not in the map.

A target that was deleted, or that is not published when you read published content, is left out without an error. So is a reference that
has no published version in the locale you read, such as a locale added to the space since: references do not fall back to the default
locale. `findReference` then returns `undefined`. The generic types `data` without checking it: check `_schema` when the field allows
several schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. Three equivalent ways build the URL; none fetches anything:

| Where              | Form                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------- |
| A template         | the `llAsset` pipe (`AssetPipe`): `data().image \| llAsset: { w: 800, f: 'webp' }`           |
| A schema component | `assetUrl(asset, params?)`                                                                   |
| Code               | `LocalessAssetService`: `link(asset, params?)`, `originalLink(asset)`, `downloadLink(asset)` |

`LocalessAssetService` also takes the asset id (a UUID, not the file name) instead of the field. Each form gives `''` for an empty field:
one left out, and one stored with no `uri`, as Localess served an empty field until it began to leave it out. To render nothing for it,
check `uri`, as below.

```html
@if (data().image?.uri) {
<img [src]="data().image | llAsset: { w: 1200, f: 'webp' }" [alt]="findAsset(data().image)?.alt ?? ''" />
}
```

- **`link` returns a rendition, never the uploaded file:** a still raster is re-encoded at its format's default quality even with no
  parameters. `originalLink(asset)` returns the uploaded bytes, and `downloadLink(asset)` serves them so the browser saves the file, under
  its real name, non-ASCII names included. Neither takes parameters.
- **`findAsset`** returns the asset's `AssetMetadata` (`alt`, `width`, `height`, `size`, `type`, …) when the content was fetched with
  `resolveAsset: true`: `findAsset(asset)` in a schema component, `findAsset(assets, asset)` in code.

### Transform parameters: `AssetTransformParams`

| Param       | Type                                                      | What it does                                                                                                                           |
| ----------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `w`         | whole number, 1-8192                                      | Width in pixels. Alone, height follows the aspect ratio                                                                                |
| `h`         | whole number, 1-8192                                      | Height in pixels. Alone, width follows the aspect ratio                                                                                |
| `q`         | whole number, 1-100                                       | Output quality. Omitted, each encoder uses its default (JPEG and WebP 80, AVIF 50); on PNG it reduces the image to at most 256 colours |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'`                     | Output format. Nothing is converted without it                                                                                         |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | With both `w` and `h`: `cover` (the default) crops, `inside` shrinks to fit without cropping                                           |
| `thumbnail` | `boolean`                                                 | The first frame of an animated WebP or GIF, or a frame of a video (set `w` too)                                                        |

A `w`, `h` or `q` that is not a whole number in range throws a `TypeError` when the URL is built, because the API would answer `400` and the
CDN would cache that error for an hour. Guard values from content (`NaN`, `null`) before passing them. `buildAssetQueryString(params)`
returns the query string alone.

### `NgOptimizedImage`

`provideLocaless()` provides Angular's `IMAGE_LOADER`, so `ngSrc` with a Localess asset URL gets resized images with no setup: Angular asks
for each width of its `srcset`, and the loader adds `w`. Pass other parameters through `[loaderParams]`:

```html
@if (data().image?.uri) {
<img [ngSrc]="data().image | llAsset" width="800" height="600" [loaderParams]="{ f: 'webp', q: 70 }" alt="" />
}
```

- Keep the `@if`: `llAsset` gives `''` for an empty field, and `NgOptimizedImage` throws for an empty `ngSrc` in development.
- Angular's width wins over a `w` in `loaderParams`.
- The height Angular derives is not sent: `w` and `h` together would crop to a box. Pass `h` in `loaderParams` when you want that.
- Only URLs under `<origin>/api/cdn/v1/spaces/<spaceId>/assets/` (and the older `/api/v1/` path) are changed; any other `ngSrc` passes
  through.

## Rich text

A rich text field holds the editor's JSON (TipTap format). Render it with the `<ll-rich-text>` component, built on `@localess/richtext`,
with no TipTap at runtime:

```html
<ll-rich-text [content]="data().body" />
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined`, which render nothing. It renders Angular elements, which
hydrate, and updates them in place when `content` changes. A link without a usable URL (empty, or a `javascript:` or `data:` one) renders as
its text. For an HTML string, see the [`llRichText` pipe](#an-html-string-llrichtext).

### Adding a class or attribute

`attributes` keeps the default elements and adds to them, at every depth. Pass a field of your class:

```typescript
import { Component } from '@angular/core';
import { LocalessRichText, type LocalessRichTextAttributes, SchemaComponent } from '@localess/angular';

@Component({
  selector: 'app-article',
  imports: [LocalessRichText],
  template: `<ll-rich-text [content]="data().body" [attributes]="attributes" />`,
})
export class ArticleComponent extends SchemaComponent<Article> {
  readonly attributes: LocalessRichTextAttributes = {
    link: { class: 'link' },
    heading: ({ level }) => ({ class: `title-${level}` }),
  };
}
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list). A `class` is added to the one set in the editor, any other value replaces the editor's, and `null`
leaves the attribute out (`target: null`). A code block's attributes go on its `<pre>`, and a link's `href` is checked like the editor's. A
heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A type with an entry in `components` ignores
`attributes`. Values are strings or numbers, and are escaped for you. Styles scoped to your component do not reach these elements: use a
utility class or a global one.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```typescript
readonly attributes: LocalessRichTextAttributes = {
  link: ({ href }) => (/^\/(?!\/)/.test(href) ? { target: null, rel: null } : {}),
};
```

The pattern matches `/about`, and not `//example.com`, which is another site. A click then loads the whole app again. For a `routerLink`,
give rich text a link component instead, as `components = { link: RichTextLink }` ([below](#overriding-a-node-or-mark)):

```typescript
import { NgTemplateOutlet } from '@angular/common';
import { Component, input, type TemplateRef } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-rich-text-link',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    @if (href().startsWith('/') && !href().startsWith('//')) {
      <a [routerLink]="href()"><ng-container [ngTemplateOutlet]="children()" /></a>
    } @else {
      <a [attr.href]="href()" [attr.target]="target()" [attr.rel]="rel()"><ng-container [ngTemplateOutlet]="children()" /></a>
    }
  `,
})
export class RichTextLink {
  readonly href = input.required<string>();
  readonly target = input<string>();
  readonly rel = input<string>();
  readonly children = input.required<TemplateRef<unknown>>();
}
```

### Overriding a node or mark

`components` maps a node or mark type to an Angular component, which applies at every depth (a list inside a list too). Each input it
declares gets the prop of that name, and `children` gets the content, as a template to insert with `ngTemplateOutlet`:

```typescript
import { NgTemplateOutlet } from '@angular/common';
import { Component, input, type TemplateRef } from '@angular/core';

@Component({
  selector: 'a[app-rich-link]',
  imports: [NgTemplateOutlet],
  host: { '[attr.href]': 'href()', '[attr.target]': 'target()', class: 'link' },
  template: '<ng-container [ngTemplateOutlet]="children()" />',
})
export class RichLink {
  readonly href = input.required<string>();
  readonly target = input<string>();
  readonly children = input.required<TemplateRef<unknown>>();
}
```

```typescript
import { Component } from '@angular/core';
import { type LocalessAngularRichTextComponents, LocalessRichText, SchemaComponent } from '@localess/angular';

@Component({
  selector: 'app-article',
  imports: [LocalessRichText],
  template: `<ll-rich-text [content]="data().body" [components]="components" />`,
})
export class ArticleComponent extends SchemaComponent<Article> {
  readonly components: LocalessAngularRichTextComponents = { link: RichLink };
}
```

- **Take the content through `children`, not `<ng-content>`,** which stays empty: Angular cannot hydrate content projected into a component
  created in code.
- **The selector decides the host element.** Angular creates `<a>` for `a[app-rich-link]`, and an extra `<app-rich-link>` around your
  template for `app-rich-link`. Use `li[…]` for a `listItem`: a `<ul>` may hold only `<li>`. The same goes for `table[…]`, `tr[…]`, `th[…]`
  and `td[…]`.
- **A `heading` component gets all six levels, and its selector gives one tag:** with `h2[app-heading]` every heading is an `<h2>`. Register
  a component per level (`{ h1: TitleOne, h2: TitleTwo }`), or use a plain `app-heading` and create the `<h1>` to `<h6>` in its template
  with `@switch (level())`. For a class or an `id` alone, `attributes` is enough.
- **Keep block elements out of a `link`** or another mark: it sits inside a `<p>`, where the browser moves a `<div>` or `<dialog>` out of
  the server's HTML, and hydration fails. Create them when they open.

| Type                         | Inputs besides `children`                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `link`                       | `href` (never empty, already checked), `target?`, `rel?`, `class?`                                                  |
| `heading`                    | `level` (1 to 6), `text`: its plain text, for an anchor `id`                                                        |
| `h1` to `h6`                 | the same, for one level; used before `heading`                                                                      |
| `codeBlock`                  | `language?`, `text`: the code, for a syntax highlighter                                                             |
| `orderedList`                | `start?`, absent when the list starts at 1                                                                          |
| `text`                       | `text`, `marks?`: the formatting, which your component then applies itself                                          |
| `image`                      | `src` (never empty, already checked), `alt` (`''` for an image without one), `title?`, `asset?`: the asset it shows |
| `tableHeader`, `tableCell`   | `align?` (`'left'`, `'center'`, `'right'`), `colspan?`, `rowspan?`                                                  |
| every other node or mark     | none                                                                                                                |
| a type the SDK does not know | `attrs`: its stored attributes, as one object. Pick what you need; never spread it                                  |

An input you do not declare is left out. Declare those marked `?` with `input<string>()`, not `input.required`.
`LocalessRichTextComponentProps[type]` types the values: `input.required<LocalessRichTextComponentProps['heading']['level']>()`.

The playground's
[`rich-text` folder](https://github.com/localess/localess-js/tree/main/playgrounds/angular-ssr/src/app/shared/components/rich-text) is a
complete example, for a rich text field and for parsed markdown: a link that asks in a `<dialog>` before a visitor leaves the site (created
on the click), a code block with its language as a caption, heading anchors and classes, all set in one `SiteRichTextComponent` that the
pages use.
[`everyElement`](https://github.com/localess/localess-js/blob/main/playgrounds/angular-ssr/src/app/shared/components/rich-text/every-element.component.ts)
has a component for each node and mark to start from, and
[its page](https://github.com/localess/localess-js/blob/main/playgrounds/angular-ssr/src/app/shared/components/localess/rich-text-page/rich-text-page.component.ts)
shows them next to the default elements.

### Images of an asset

An image can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. It
gets its address in the space of `provideLocaless()`, in `<ll-rich-text>` and in the pipe. To change the address, pass `assetLink`:

```typescript
import { Component } from '@angular/core';
import { LocalessRichText, type LocalessRichTextAssetLink, SchemaComponent } from '@localess/angular';

@Component({
  selector: 'app-article',
  imports: [LocalessRichText],
  template: `<ll-rich-text [content]="data().body" [assetLink]="assetLink" />`,
})
export class ArticleComponent extends SchemaComponent<Article> {
  readonly assetLink: LocalessRichTextAssetLink = asset => this.assetUrl(asset, { w: 1200, f: 'webp' });
}
```

An image without an address renders as its `alt` text, with a warning in the console. A component for `image` gets the address as `src`, and
can declare an `asset` input to build other sizes for a `srcset`. An image that is alone in its paragraph has no `<p>` around it, so the
component can render a `<figure>`.

### Markdown

A `markdown` field holds a string. Parse it with `@localess/richtext`, which you add to your `dependencies`, and render the document like a
rich text field, with the same `components` and `attributes`:

```typescript
import { Component, computed } from '@angular/core';
import { LocalessRichText, type LocalessRichTextAttributes, SchemaComponent } from '@localess/angular';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

@Component({
  selector: 'app-article',
  imports: [LocalessRichText],
  template: `<ll-rich-text [content]="text()" [attributes]="attributes" />`,
})
export class ArticleComponent extends SchemaComponent<Article> {
  readonly text = computed(() => parseMarkdownToRichText(this.data().text).doc);
  readonly attributes: LocalessRichTextAttributes = { image: { loading: 'lazy' } };
}
```

The document has the nodes of a rich text field, images, line breaks and tables included, but its images have a `src` and no `asset`. An
image without a usable URL renders as its `alt` text. Raw HTML in the source, other than `<u>` and `<br>`, shows as text.

### An HTML string: `llRichText`

The `llRichText` pipe returns the same HTML as `SafeHtml`, synchronously: no `| async`, no `| llSafeHtml` after it. The browser builds it
again on hydration, and an edit replaces all of it.

```html
<div [innerHTML]="data().body | llRichText"></div>
```

Its arguments are `renderers`, `attributes` and `assetLink` (`data().body | llRichText: renderers : attributes : assetLink`). A renderer is
a function that returns HTML instead of a component. It gets `{ type, attrs, text, marks, children }`, with `children` already rendered:

```typescript
import { escapeAttr } from '@localess/angular';

type Rendered = { attrs?: Record<string, any>; children: string };

const renderers = {
  link: ({ attrs, children }: Rendered) => `<a class="link" href="${escapeAttr(attrs?.['href'] ?? '')}">${children}</a>`,
};
```

What a renderer returns is trusted as is, so escape what you insert: `escapeHtml` for text, `escapeAttr` for attribute values, `sanitizeUrl`
for a URL. A link's `attrs.href` is already checked, and never empty.

### `llSafeHtml`

`llSafeHtml` (`SafeHtmlPipe`) marks a string as trusted HTML, with `DomSanitizer` bypassed. Use it only for HTML from your own Localess
space; never for anything a visitor can write.

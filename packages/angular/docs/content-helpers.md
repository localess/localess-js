# Links, references, assets and rich text

Each has a form for templates and one for code. In a schema component, the `SchemaComponent` methods read the component's own `links`,
`references` and `assets` inputs (`docs/components.md`).

## Links: `findLink`, `llLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. Fetch with `resolveLink: true` and pass `links` down to every
nested block; without them every content link resolves to `/not-found`.

```html
<!-- in a schema component -->
<a [href]="findLink(data().link)" [target]="data().link.target">{{ data().label }}</a>

<!-- anywhere, with the llLink pipe (LinkPipe): the links map piped, the field as argument -->
<a [href]="content().links | llLink: data.link">Read more</a>
```

In code, `findLink(links, link)` takes the map first. An empty field gives `'#'`, whether left out (`undefined`) or stored by the editor
with no target (`uri: null`); to render no link for it, wrap the `<a>` in `@if (data().link?.uri)`.

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

The path has no locale prefix: add your router's, and use `routerLink` for internal links if the app routes on the client.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true`, the referenced documents are in `references`. In a
schema component, `findReference<R>(reference)` returns one, or `undefined` when the field is empty or the document is not there; in code,
`findReference<R>(references, reference)`:

```html
@if (findReference(data().author); as author) {
<ng-container [llComponent]="author.data" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
}
```

References resolve one level deep: a referenced document's own references are not in the map. A deleted target is left out without an error,
and `findReference` returns `undefined` for it. The generic types `data` without checking it: check `_schema` when the field allows several
schemas.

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

| Param       | Type                                                      | What it does                                                                                       |
| ----------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `w`         | whole number, 1-8192                                      | Width in pixels. Alone, height follows the aspect ratio                                            |
| `h`         | whole number, 1-8192                                      | Height in pixels. Alone, width follows the aspect ratio                                            |
| `q`         | whole number, 1-100                                       | Output quality. Omitted, each encoder uses its default (JPEG and WebP 80, AVIF 50); PNG ignores it |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'`                     | Output format. Nothing is converted without it                                                     |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | With both `w` and `h`: `cover` (the default) crops, `inside` shrinks to fit without cropping       |
| `thumbnail` | `boolean`                                                 | The first frame of an animated WebP or GIF, or a frame of a video                                  |

A `w`, `h` or `q` that is not a whole number in range throws a `TypeError` when the URL is built, because the API would answer `400` and the
CDN would cache that error for an hour. Guard values from content (`NaN`, `null`) before passing them. `buildAssetQueryString(params)`
returns the query string alone.

### `NgOptimizedImage`

`provideLocaless()` provides Angular's `IMAGE_LOADER`, so `ngSrc` with a Localess asset URL gets resized images with no setup: Angular asks
for each width of its `srcset`, and the loader adds `w`. Pass other parameters through `[loaderParams]`:

```html
<img [ngSrc]="data().image | llAsset" width="800" height="600" [loaderParams]="{ f: 'webp', q: 70 }" alt="" />
```

- Angular's width wins over a `w` in `loaderParams`.
- The height Angular derives is not sent: `w` and `h` together would crop to a box. Pass `h` in `loaderParams` when you want that.
- Only URLs under `<origin>/api/cdn/v1/spaces/<spaceId>/assets/` (and the older `/api/v1/` path) are changed; any other `ngSrc` passes
  through.

## Rich text

A rich text field holds the editor's JSON (TipTap format). Render it with the `llRichText` pipe or the `<ll-rich-text>` component, built on
`@localess/richtext`, with no TipTap at runtime:

```html
<div [innerHTML]="data().body | llRichText"></div> <ll-rich-text [content]="data().body" />
```

- Both take the field value, a node, an array of nodes, or `null`/`undefined`, which render nothing.
- The pipe is synchronous and returns `SafeHtml`: no `| async`, no `| llSafeHtml` after it.
- Link `href`s are sanitized: a `javascript:` or `data:` URL becomes `''`.

### Overriding a node or mark

Both take renderers, a map of node or mark type to a function that returns HTML: `data().body | llRichText: renderers`, or
`<ll-rich-text [content]="data().body" [renderers]="renderers" />`. A renderer gets `{ type, attrs, text, marks, children }`, with
`children` already rendered:

```typescript
import { escapeAttr, LocalessRichText, SchemaComponent } from '@localess/angular';

type Rendered = { attrs?: Record<string, any>; children: string };

@Component({
  selector: 'app-article',
  imports: [LocalessRichText],
  template: `<ll-rich-text [content]="data().body" [renderers]="renderers" />`,
})
export class ArticleComponent extends SchemaComponent<Article> {
  readonly renderers = {
    paragraph: ({ children }: Rendered) => `<p class="lead">${children}</p>`,
    link: ({ attrs, children }: Rendered) => `<a class="link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>`,
  };
}
```

What a renderer returns is trusted as is, so escape what you insert: `escapeHtml` for text, `escapeAttr` for attribute values, `sanitizeUrl`
for a URL. A link's `attrs.href` is already sanitized.

### `llSafeHtml`

`llSafeHtml` (`SafeHtmlPipe`) marks a string as trusted HTML, with `DomSanitizer` bypassed. Use it only for HTML from your own Localess
space; never for anything a visitor can write.

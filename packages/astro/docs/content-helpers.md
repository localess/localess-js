# Links, references, assets and rich text

## Links: `findLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. `findLink(links, link)` turns it into an href. Fetch with
`resolveLink: true` and pass `links` down to every nested block (`docs/components.md`); without them every content link resolves to
`/not-found`.

```astro
---
// src/components/localess/Button.astro
import { findLink, localessEditable, type LocalessSchemaProps } from '@localess/astro';
import type { Button } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Button>;

const { data, links } = Astro.props;
---

<a {...localessEditable(data)} href={findLink(links, data.link)} target={data.link?.target}>{data.label}</a>
```

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

### With the locale in the URL

The path has no locale prefix. When your URLs start with the locale, add it to content links only: a `url` link (`https://…`) and `'#'` stay
as they are.

```typescript
// src/lib/locale-href.ts
import { findLink, type ContentLink, type Links } from '@localess/astro';

export function localeHref(links: Links | undefined, link: ContentLink | undefined, locale: string | undefined): string {
  const href = findLink(links, link);
  return locale && link?.type === 'content' && href !== '#' ? `/${locale}${href}` : href;
}
```

In a schema component: `href={localeHref(links, data.link, locale)}`, with the `locale` prop: the locale the page was served in.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true`, the referenced documents are in `references`, and
`findReference(references, reference)` returns one, or `undefined` when the field is empty or the document is not there:

```astro
---
// src/components/localess/Article.astro
import { findReference, localessEditable, type LocalessSchemaProps } from '@localess/astro';
import LocalessComponent from '@localess/astro/LocalessComponent.astro';
import type { Article, Author } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Article>;

const { data, links, references, assets, locale } = Astro.props;
const author = findReference<Author>(references, data.author);
---

<article {...localessEditable(data)}>
  {author?.data && <LocalessComponent data={author.data} links={links} references={references} assets={assets} locale={locale} />}
</article>
```

References resolve one level deep: a referenced document's own references are not in the map.

A target that was deleted, or that is not published when you read published content, is left out without an error. So is a reference that
has no published version in the locale you read, such as a locale added to the space since: references do not fall back to the default
locale. `findReference` then returns `undefined`. The generic types `data` without checking it: check `_schema` when the field allows
several schemas.

## Assets: `resolveAsset`

An asset field holds `{ kind: 'asset', uri }`, not a URL. `resolveAsset(asset, params?)` builds the URL from the `origin` and `spaceId` of
`localess()`. It fetches nothing and needs no client or token, so call it while rendering, in an endpoint, in a `<script>` or in a hydrated
component (`client:*`).

```astro
---
// src/components/localess/Hero.astro
import { findAsset, localessEditable, resolveAsset, type LocalessSchemaProps } from '@localess/astro';
import type { Hero } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Hero>;

const { data, assets } = Astro.props;
const meta = findAsset(assets, data.image); // fetched with resolveAsset: true
---

<section {...localessEditable(data)}>
  {data.image?.uri && (
    <img src={resolveAsset(data.image, { w: 1200, f: 'webp' })} alt={meta?.alt ?? ''} width={meta?.width} height={meta?.height} />
  )}
</section>
```

- `resolveAsset(asset, params?)` returns a re-encoded rendition, even with no parameters. Parameters (`AssetTransformParams`): `w`, `h`
  (whole pixels, 1-8192), `q` (1-100), `f` (`'webp' | 'jpeg' | 'png' | 'avif'`), `fit`
  (`'cover' | 'contain' | 'inside' | 'outside' | 'fill'`, when both `w` and `h` are set; `cover`, the default, crops), `thumbnail`. A value
  that is not a whole number in range throws a `TypeError`.
- `resolveAssetOriginal(asset)` returns the uploaded bytes, served inline; `resolveAssetDownload(asset)` makes the browser save the file.
  Neither takes parameters.
- Each gives `''` for an empty field: one left out, and one stored with no `uri`, as Localess served an empty field until it began to leave
  it out. To render nothing for it, check `data.image?.uri`.
- `findAsset(assets, asset)` returns the asset's `AssetMetadata` (`alt`, `width`, `height`, `size`, `type`, …), or `undefined` when the
  content was not fetched with `resolveAsset: true`.
- The `resolveAsset: true` fetch option and the `resolveAsset()` function share a name only: the option fills `assets`, the function builds
  a URL.

## Rich text

A rich text field holds the editor's JSON (TipTap format). Render it with `LocalessRichText`, built on `@localess/richtext`, with no TipTap
at runtime:

```astro
---
// src/components/localess/Article.astro
import { localessEditable, localessEditableField, type LocalessSchemaProps } from '@localess/astro';
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import type { Article } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Article>;

const { data } = Astro.props;
---

<article {...localessEditable(data)}>
  <div {...localessEditableField<Article>('body')}>
    <LocalessRichText content={data.body} />
  </div>
</article>
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined` (which render nothing). It renders every element of the
Localess editor: headings, paragraphs, bold, italic, strike, underline, code, lists, code blocks, blockquotes, horizontal rules, links,
images, tables and line breaks. A link without a usable URL (empty, or a `javascript:` or `data:` one) renders as its text. An unknown node
type is skipped with a warning (none when `NODE_ENV === 'production'`), unless `components` has one for it.

### Adding a class or attribute

`attributes` keeps the default elements and adds to them, at every depth:

```astro
<LocalessRichText
  content={data.body}
  attributes={{ link: { class: 'link' }, heading: ({ level }) => ({ class: `title-${level}` }) }}
/>
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list). A `class` is added to the one set in the editor, any other value replaces the editor's, and `null`
leaves the attribute out (`target: null`). A code block's attributes go on its `<pre>`, and a link's `href` is checked like the editor's. A
heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A type with an entry in `components` ignores
`attributes`. Values are strings or numbers, and are escaped for you. `LocalessRichTextAttributes` types the map. Styles scoped to your
component do not reach this HTML: use a utility class, a global one, or `:global()`.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```astro
<LocalessRichText
  content={data.body}
  attributes={{ link: ({ href }) => (href.startsWith('/') ? { target: null, rel: null } : {}) }}
/>
```

### Overriding a node or mark

`components` maps a node or mark type to an Astro component, which applies at every depth (a list inside a list too). It gets plain props,
and its children in the default slot. Its own `<style>` and `<script>` work as in any component:

```astro
---
// src/components/RichLink.astro
import type { LocalessRichTextComponentProps } from '@localess/astro';

type Props = LocalessRichTextComponentProps['link'];

const { href, target, rel } = Astro.props;
---

<a href={href} target={target} rel={rel} class="link"><slot /></a>
```

```astro
---
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import RichLink from '../RichLink.astro';
---

<LocalessRichText content={data.body} components={{ link: RichLink }} />
```

| Type                         | Props besides the slot                                                                                              |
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

`LocalessRichTextComponentProps[type]` types a component's props, `LocalessAstroRichTextComponents` the map.

For an interactive React, Vue or Svelte component, wrap it in an Astro component that sets the `client:*` directive, and pass the slot on:
`<Dialog client:load href={href}><slot /></Dialog>`. Given to `components` directly, it renders as HTML only, without its JavaScript.

The playground's [`rich-text` folder](https://github.com/localess/localess-js/tree/main/playgrounds/astro-ssr/src/components/rich-text) is a
complete example, for a rich text field and for parsed markdown: a link that asks in a `<dialog>` before a visitor leaves the site (one
dialog in the layout, since a `<p>` can't hold it, opened by a script), a code block with its language as a caption, heading anchors and
classes, all set in one `SiteRichText` component that the pages use.
[`everyElement`](https://github.com/localess/localess-js/blob/main/playgrounds/astro-ssr/src/components/rich-text/every-element.ts) has a
component for each node and mark to start from, and
[its page](https://github.com/localess/localess-js/blob/main/playgrounds/astro-ssr/src/components/localess/RichTextPage.astro) shows them
next to the default elements.

### Images of an asset

An image can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. It
gets its address in the space of the `localess()` integration. To change the address, pass `assetLink`:

```astro
<LocalessRichText content={data.body} assetLink={asset => resolveAsset(asset, { w: 1200, f: 'webp' })} />
```

`resolveAsset` comes from `@localess/astro`. An image without an address renders as its `alt` text, with a warning in development. A
component for `image` gets the address as `src`, and `asset` with it, to build other sizes for a `srcset`. An image that is alone in its
paragraph has no `<p>` around it, so the component can render a `<figure>`. `asset` is an object, not an attribute: take it out before you
spread the rest of `Astro.props` onto an `<img>`.

### Markdown

A `markdown` field holds a string. Parse it with `@localess/richtext`, which you add to your `dependencies`, and render the document like a
rich text field, with the same `components` and `attributes`:

```astro
---
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

const { data } = Astro.props;
---

<LocalessRichText content={parseMarkdownToRichText(data.text).doc} attributes={{ image: { loading: 'lazy' } }} />
```

The document has the nodes of a rich text field, images, line breaks and tables included, but its images have a `src` and no `asset`. An
image without a usable URL renders as its `alt` text. Raw HTML in the source, other than `<u>` and `<br>`, shows as text.

### Without the component

`renderRichTextToHtml(content, options?)` returns an HTML string, for an endpoint or an RSS feed. Its options
(`LocalessRichTextHtmlOptions`) are `assetLink`, which has no default here (pass `resolveAsset`), `attributes`, and `renderers`: functions
instead of components, typed with `LocalessRichTextRenderers<string>`. `renderLocalessRichTextToHtml` is the same function under its older
name.

```typescript
import { escapeAttr, renderRichTextToHtml } from '@localess/astro';

const html = renderRichTextToHtml(content.data?.body, {
  renderers: { link: ({ attrs, children }) => `<a class="link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>` },
});
```

What a renderer returns is trusted as is, so escape what you insert: `escapeHtml` for text, `escapeAttr` for attribute values, `sanitizeUrl`
for a URL. In a component, use `LocalessRichText`, not `set:html` with this string.

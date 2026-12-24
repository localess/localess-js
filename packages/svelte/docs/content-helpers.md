# Links, references, assets and rich text

## Links: `findLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. `findLink(links, link)` turns it into an href. Fetch with
`resolveLink: true` and pass `links` down to every nested block (`docs/components.md`); without them every content link resolves to
`/not-found`.

```svelte
<script lang="ts">
  import { findLink, localessEditable, type LocalessSchemaProps } from '@localess/svelte';
  import type { Button } from '../../../../.localess/localess';

  let { data, links }: LocalessSchemaProps<Button> = $props();
</script>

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
import { findLink, type ContentLink, type Links } from '@localess/svelte';

export function localeHref(links: Links | undefined, link: ContentLink | undefined, locale: string | undefined): string {
  const href = findLink(links, link);
  return locale && link?.type === 'content' && href !== '#' ? `/${locale}${href}` : href;
}
```

In a schema component: `href={localeHref(links, data.link, locale)}`, with the `locale` prop: the locale the page was served in.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true`, the referenced documents are in `references`, and
`findReference(references, reference)` returns one, or `undefined` when the field is empty or the document is not there:

```svelte
<script lang="ts">
  import { findReference, LocalessComponent, type LocalessSchemaProps } from '@localess/svelte';
  import type { Article, Author } from '../../../../.localess/localess';

  let { data, links, references, assets, locale }: LocalessSchemaProps<Article> = $props();
  const author = $derived(findReference<Author>(references, data.author));
</script>

{#if author?.data}
  <LocalessComponent data={author.data} {links} {references} {assets} {locale} />
{/if}
```

References resolve one level deep: a referenced document's own references are not in the map.

A target that was deleted, or that is not published when you read published content, is left out without an error. So is a reference that
has no published version in the locale you read, such as a locale added to the space since: references do not fall back to the default
locale. `findReference` then returns `undefined`. The generic types `data` without checking it: check `_schema` when the field allows
several schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. Build the URL with `resolveAsset`, from the `origin` and `spaceId` of
`defineLocaless()`. It needs no token and fetches nothing, so it is cheap to call while rendering. In a `+page.server.ts`, which runs before
the layout, use the client's `assetLink`, `assetOriginalLink` and `assetDownloadLink`.

```svelte
<script lang="ts">
  import { findAsset, resolveAsset, type LocalessSchemaProps } from '@localess/svelte';
  import type { Hero } from '../../../../.localess/localess';

  let { data, assets }: LocalessSchemaProps<Hero> = $props();
  const meta = $derived(findAsset(assets, data.image)); // fetched with resolveAsset: true
</script>

{#if data.image?.uri}
  <img src={resolveAsset(data.image, { w: 1200, f: 'webp' })} alt={meta?.alt ?? ''} width={meta?.width} height={meta?.height} />
{/if}
```

- `resolveAsset(asset, params?)` returns a re-encoded rendition. Parameters: `w`, `h` (whole pixels, 1-8192), `q` (1-100), `f`
  (`'webp' | 'jpeg' | 'png' | 'avif'`), `fit` (`'cover' | 'contain' | 'inside' | 'outside' | 'fill'`, when both `w` and `h` are set),
  `thumbnail`. A value that is not a whole number in range throws a `TypeError`.
- `resolveAssetOriginal(asset)` returns the URL of the uploaded bytes; `resolveAssetDownload(asset)` makes the browser save the file.
  Neither takes parameters.
- Each gives `''` for an empty field: one left out, and one stored with no `uri`, as Localess served an empty field until it began to leave
  it out. To render nothing for it, check `uri`, as above.
- `findAsset(assets, asset)` returns the asset's `AssetMetadata` (`alt`, `width`, `height`, `size`, `type`, …), or `undefined` when the
  content was not fetched with `resolveAsset: true`.

## Rich text

A rich text field holds the editor's JSON (TipTap format). Render it with `LocalessRichText`, built on `@localess/richtext`, with no TipTap
at runtime:

```svelte
<LocalessRichText content={data.body} />
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined` (which render nothing). It renders Svelte elements, on the
server too, and re-renders when `content` changes, so live edits show. A link without a usable URL (empty, or a `javascript:` or `data:`
one) renders as its text.

### Adding a class or attribute

`attributes` keeps the default elements and adds to them, at every depth:

```svelte
<LocalessRichText
  content={data.body}
  attributes={{ link: { class: 'link' }, heading: ({ level }) => ({ class: `title-${level}` }) }}
/>
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list). A `class` (a string) is added to the one set in the editor, any other value replaces the editor's,
and `null` leaves the attribute out (`target: null`). An event handler such as `onclick` works. A code block's attributes go on its `<pre>`,
and a link's `href` is checked like the editor's. A heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A
type with an entry in `components` ignores `attributes`. `LocalessSvelteRichTextAttributes` types the map. Styles scoped to your component
do not reach these elements: use a utility class, a global one, or `:global()`.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```svelte
<LocalessRichText
  content={data.body}
  attributes={{ link: ({ href }) => (/^\/(?!\/)/.test(href) ? { target: null, rel: null } : {}) }}
/>
```

The pattern matches `/about`, and not `//example.com`, which is another site.

### Overriding a node or mark

`components` maps a node or mark type to a Svelte component, which applies at every depth (a list inside a list too). It gets plain props,
and its children as the `children` snippet:

```svelte
<!-- RichLink.svelte -->
<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, href, target, rel }: LocalessSvelteRichTextComponentProps['link'] = $props();
</script>

<a {href} {target} {rel} class="link">{@render children()}</a>
```

```svelte
<LocalessRichText content={data.body} components={{ link: RichLink }} />
```

| Type                         | Props besides `children`                                                                                            |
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

A mark always has `children`; a node has none when it is empty, so render a node's with `{@render children?.()}`.
`LocalessSvelteRichTextComponentProps[type]` types a component's props, `LocalessSvelteRichTextComponents` the map.

The playground's
[`rich-text` folder](https://github.com/localess/localess-js/tree/main/playgrounds/svelte-kit-ssr/src/lib/components/rich-text) is a
complete example, for a rich text field and for parsed markdown: a link that asks in a `<dialog>` before a visitor leaves the site (created
on the click, since a `<p>` can't hold a dialog in the server's HTML), a code block with its language as a caption, heading anchors and
classes, all set in one `SiteRichText` component that the pages use.
[`everyElement`](https://github.com/localess/localess-js/blob/main/playgrounds/svelte-kit-ssr/src/lib/components/rich-text/every-element.ts)
has a component for each node and mark to start from, and
[its page](https://github.com/localess/localess-js/blob/main/playgrounds/svelte-kit-ssr/src/lib/components/localess/RichTextPage.svelte)
shows them next to the default elements.

### Images of an asset

An image can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. It
gets its address from `resolveAsset`. To change the address, pass `assetLink`:

```svelte
<script lang="ts">
  import { LocalessRichText, resolveAsset } from '@localess/svelte';

  let { data } = $props();
</script>

<LocalessRichText content={data.body} assetLink={asset => resolveAsset(asset, { w: 1200, f: 'webp' })} />
```

An image without an address renders as its `alt` text, with a warning in the console. A component for `image` gets the address as `src`, and
`asset` with it, to build other sizes for a `srcset`. An image that is alone in its paragraph has no `<p>` around it, so the component can
render a `<figure>`. `asset` is an object, not an attribute: take it out before you spread the rest onto an `<img>`.

### Markdown

A `markdown` field holds a string. Parse it with `@localess/richtext`, which you add to your `dependencies`, and render the document like a
rich text field, with the same `components` and `attributes`:

```svelte
<script lang="ts">
  import { LocalessRichText } from '@localess/svelte';
  import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

  let { data } = $props();
</script>

<LocalessRichText content={parseMarkdownToRichText(data.text).doc} attributes={{ image: { loading: 'lazy' } }} />
```

The document has the nodes of a rich text field, images, line breaks and tables included, but its images have a `src` and no `asset`. An
image without a usable URL renders as its `alt` text. Raw HTML in the source, other than `<u>` and `<br>`, shows as text.

### An HTML string

For a feed or an email, `renderRichTextToHtml(content, options?)` returns the same HTML as a string. Its options
(`LocalessRichTextHtmlOptions`) are `assetLink`, which has no default here (pass `resolveAsset`), `attributes`, with strings and numbers as
values, and `renderers`: functions `({ children, attrs }) => string` instead of components, which must escape what they insert with
`escapeHtml` for text, `escapeAttr` for attribute values and `sanitizeUrl` for a URL. In a component, use `LocalessRichText`, not `{@html}`
with this string.

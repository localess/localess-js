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

<a {...localessEditable(data)} href={findLink(links, data.link)} target={data.link.target}>{data.label}</a>
```

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

The path has no locale prefix: add your route's.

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

References resolve one level deep: a referenced document's own references are not in the map. A deleted target is left out without an error,
and `findReference` returns `undefined` for it. The generic types `data` without checking it: check `_schema` when the field allows several
schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. Build the URL with the client's `assetLink`; it fetches nothing, so it is cheap to
call while rendering. In a component, take the client from `getLocaless()`; in `+page.server.ts`, use the server's client.

```svelte
<script lang="ts">
  import { findAsset, getLocaless, type LocalessSchemaProps } from '@localess/svelte';
  import type { Hero } from '../../../../.localess/localess';

  let { data, assets }: LocalessSchemaProps<Hero> = $props();
  const client = getLocaless();
  const meta = $derived(findAsset(assets, data.image)); // fetched with resolveAsset: true
</script>

{#if data.image?.uri}
  <img src={client.assetLink(data.image, { w: 1200, f: 'webp' })} alt={meta?.alt ?? ''} width={meta?.width} height={meta?.height} />
{/if}
```

- `assetLink(asset, params?)` returns a re-encoded rendition. Parameters: `w`, `h` (whole pixels, 1-8192), `q` (1-100), `f`
  (`'webp' | 'jpeg' | 'png' | 'avif'`), `fit` (`'cover' | 'contain' | 'inside' | 'outside' | 'fill'`, when both `w` and `h` are set),
  `thumbnail`. A value that is not a whole number in range throws a `TypeError`.
- `assetOriginalLink(asset)` returns the uploaded bytes; `assetDownloadLink(asset)` makes the browser save the file. Neither takes
  parameters.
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

`content` takes the field value, a node, an array of nodes, or `null`/`undefined` (which render nothing). It renders HTML with `{@html}` and
re-renders when `content` changes, so live edits show. Link `href`s are sanitized: a `javascript:` or `data:` URL becomes `''`.

### Overriding a node or mark

`renderers` maps a node or mark type to a function that returns HTML. It gets `{ type, attrs, text, marks, content, children }`, with
`children` already rendered:

```svelte
<script lang="ts">
  import { escapeAttr, LocalessRichText, type LocalessSchemaProps } from '@localess/svelte';
  import type { Article } from '../../../../.localess/localess';

  let { data }: LocalessSchemaProps<Article> = $props();

  type Rendered = { attrs?: Record<string, any>; children: string };

  const renderers = {
    paragraph: ({ children }: Rendered) => `<p class="lead">${children}</p>`,
    link: ({ attrs, children }: Rendered) => `<a class="link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>`,
  };
</script>

<LocalessRichText content={data.body} {renderers} />
```

What a renderer returns is trusted as is, so escape what you insert: `escapeHtml` for text, `escapeAttr` for attribute values, `sanitizeUrl`
for a URL. A link's `attrs.href` is already sanitized.

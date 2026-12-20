# Links, references, rich text and assets

## Links: `findLink(links, link)`

Turns a `ContentLink` field into an `href`. Pass the `links` map of the content it came from.

```tsx
import { findLink } from "@localess/react";

<a href={findLink(links, data.link)}>{data.label}</a>
// a link to a document → '/' + its full slug, e.g. '/blog/my-post'
//                        '/not-found' when the document is not in `links`
// a URL link           → the URL as entered
```

The path has no locale prefix. In an app whose routes start with the locale (`app/[locale]/…`), add it
yourself to document links (`data.link.type === 'content'`), not to URL links.

A document link resolves only when the content was fetched with its links (`resolveLink: true`) and
the `links` map is passed down to the component.

## References: the `references` map

A `reference` field holds `{ kind: 'reference', uri }`, where `uri` is the referenced document's id;
a `references` field holds an array of them. Fetch the content with `resolveReference: true` and pass
`references` down, as for links; then look the `uri` up in the map. Each entry is a `Content`:
`fullSlug`, `name` and the other metadata, plus `data`.

```tsx
import type { LocalessSchemaProps } from "@localess/react";
import type { Author, BlogPost } from "./.localess/localess";

export default function BlogPostAuthor({ data, references }: LocalessSchemaProps<BlogPost>) {
  const ref = data.author && references?.[data.author.uri];
  if (ref?.data?._schema !== 'Author') return null; // not resolved, or not an Author
  const author = ref.data as Author;
  return <a href={`/${ref.fullSlug}`}>{author.name}</a>;
}

export function RelatedPosts({ data, references }: LocalessSchemaProps<BlogPost>) {
  const posts = (data.related ?? []).flatMap((item) => {
    const ref = references?.[item.uri];
    return ref?.data?._schema === 'BlogPost' ? [ref] : [];
  });
  return <ul>{posts.map((post) => <li key={post.id}><a href={`/${post.fullSlug}`}>{post.name}</a></li>)}</ul>;
}
```

- **Typing.** An entry's `data` is typed `ContentData`, whatever the field points at. Check `_schema`,
  then cast to the referenced schema's type (generated, or `InferContent` with `@localess/schema`).
- **A lookup can miss.** Without `resolveReference: true` the map is empty, and a reference whose
  document was deleted is left out while the request still succeeds. Guard every lookup.
- **One level.** An entry carries no `links`, `references` or `assets` of its own, so a link, asset
  or reference inside the referenced document does not resolve from it. Render a summary and link to
  its `fullSlug` (no locale prefix, as with `findLink`), or fetch the document itself.

## Rich text: `LocalessRichText` and `renderRichText`

Renders a `ContentRichText` field (TipTap JSON) to React elements. No TipTap at runtime; works in the
browser, on the server and in Server Components.

```tsx
import { LocalessRichText, renderRichText } from "@localess/react";

<LocalessRichText content={data.body} />
<article>{renderRichText(data.body)}</article>
```

Override how a node or mark renders with `renderers`. Each renderer is a React component that receives
the node's fields and `children`:

```tsx
<LocalessRichText
  content={data.body}
  renderers={{ link: ({ attrs, children }) => <Link href={attrs.href}>{children}</Link> }}
/>
```

Supported: headings (h1 to h6), paragraphs, bold, italic, strikethrough, underline, ordered and
unordered lists, inline code, code blocks, blockquotes, horizontal rules and links. Link `href`s pass a
protocol allowlist (`javascript:` and `data:` are removed), including the `attrs.href` a custom `link`
renderer receives, so it is safe to use as is. `sanitizeUrl(url)` applies the same allowlist to a URL
you build yourself. An unknown node type is skipped, with a warning in development, unless you give a
renderer for it.

## Assets: `resolveAsset`, `resolveAssetOriginal`, `resolveAssetDownload`

Build asset URLs with these functions, never by hand: the URL format belongs to the SDK. They use the
`origin` and `spaceId` from `localessInit()`.

```typescript
import { resolveAsset, resolveAssetDownload, resolveAssetOriginal } from "@localess/react";

resolveAsset(data.heroImage);
// {origin}/api/cdn/v1/spaces/{spaceId}/assets/{uri}

resolveAsset(data.heroImage, { w: 800, h: 600, f: 'webp', q: 90 });
// .../assets/{uri}?w=800&h=600&q=90&f=webp

resolveAsset(data.video, { w: 400, thumbnail: true }); // a frame of a video or animated image

resolveAssetOriginal(data.heroImage); // .../assets/{uri}/original: the uploaded bytes, inline
resolveAssetDownload(data.brochure);  // .../assets/{uri}/download: the uploaded bytes, as an attachment
```

`resolveAsset` always returns a rendition: a still image is re-encoded at its format's default quality
even with no parameters. Only `resolveAssetOriginal` returns the uploaded file unchanged.
`resolveAssetOriginal` and `resolveAssetDownload` take no parameters; the API rejects a transform
parameter on them with `400`. The download keeps a non-ASCII file name (RFC 5987 `filename*`).

A `ContentAsset` (`{ kind: 'asset', uri }`) has no alt text or dimensions. Take alt text from another
field of your schema; when the content was fetched with `resolveAsset: true`, `content.assets` holds
each asset's metadata.

### `AssetTransformParams`

| Param | Type | Meaning |
|---|---|---|
| `w` | `number` | Width in pixels. Alone, scales proportionally. |
| `h` | `number` | Height in pixels. Alone, scales proportionally. |
| `q` | `number`, 1 to 100 | Quality for JPEG, WebP and AVIF; ignored for PNG. Omitted, each encoder uses its own default: JPEG and WebP 80, AVIF 50. |
| `f` | `'webp' \| 'jpeg' \| 'png' \| 'avif'` | Output format. |
| `fit` | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | Applies only when both `w` and `h` are set. Default `cover`, which crops; `inside` shrinks to fit without cropping. |
| `thumbnail` | `boolean` | First frame of an animated WebP or GIF, or a frame of a video. |

SVG files are returned unchanged; `w`, `h` and `f` are ignored for them.

These parameters do not exist: `download` and `f: 'original'` (removed in v4; the API rejects them
with `400`). Use `resolveAssetDownload` / `resolveAssetOriginal`. To resize without converting, name
the source format: `{ w: 400, f: 'jpeg' }`.

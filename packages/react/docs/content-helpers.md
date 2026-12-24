# Links, references, rich text and assets

## Links: `findLink(links, link)`

Turns a `ContentLink` field into an `href`. Pass the `links` map of the content it came from.

```tsx
import { findLink } from '@localess/react';

<a href={findLink(links, data.link)}>{data.label}</a>;
// a link to a document → '/' + its full slug, e.g. '/blog/my-post'
//                        '/not-found' when the document is not in `links`
// a URL link           → the URL as entered
// an empty link field  → '#'
```

A document link resolves only when the content was fetched with its links (`resolveLink: true`) and the `links` map is passed down to the
component.

### With the locale in the URL

The path has no locale prefix. When your URLs start with the locale, add it to content links only: a `url` link (`https://…`) and `'#'` stay
as they are.

```typescript
// lib/locale-href.ts
import { findLink, type ContentLink, type Links } from '@localess/react';

export function localeHref(links: Links | undefined, link: ContentLink | undefined, locale: string | undefined): string {
  const href = findLink(links, link);
  return locale && link?.type === 'content' && href !== '#' ? `/${locale}${href}` : href;
}
```

In a schema component: `<a href={localeHref(links, data.link, locale)}>`, with the `locale` prop: the locale the page was served in.

## References: `findReference(references, reference)`

A `reference` field holds `{ kind: 'reference', uri }`, where `uri` is the referenced document's id; a `references` field holds an array of
them. Fetch the content with `resolveReference: true` and pass `references` down, as for links; then `findReference` returns the referenced
`Content`: `fullSlug`, `name` and the other metadata, plus `data`.

```tsx
import { findReference, type LocalessSchemaProps } from '@localess/react';
import type { Author, BlogPost } from './.localess/localess';

export default function BlogPostAuthor({ data, references }: LocalessSchemaProps<BlogPost>) {
  const ref = findReference<Author>(references, data.author);
  if (ref?.data?._schema !== 'Author') return null; // not resolved, or not an Author
  return <a href={`/${ref.fullSlug}`}>{ref.data.name}</a>;
}

export function RelatedPosts({ data, references }: LocalessSchemaProps<BlogPost>) {
  const posts = (data.related ?? []).flatMap(item => {
    const ref = findReference<BlogPost>(references, item);
    return ref?.data?._schema === 'BlogPost' ? [ref] : [];
  });
  return (
    <ul>
      {posts.map(post => (
        <li key={post.id}>
          <a href={`/${post.fullSlug}`}>{post.name}</a>
        </li>
      ))}
    </ul>
  );
}
```

- **Typing.** The generic types `data` as the schema you name (generated, or `InferContent` with `@localess/schema`) without checking it: a
  field may point at more than one schema, so check `_schema` before you rely on it.
- **A lookup can miss.** Without `resolveReference: true` there is no map. With it, a target that was deleted, or that is not published when
  you read published content, is left out while the request still succeeds. So is one that has no published version in the locale you read,
  such as a locale added to the space since: references do not fall back to the default locale. `findReference` returns `undefined` then,
  and for an empty field.
- **One level.** An entry carries no `links`, `references` or `assets` of its own, so a link, asset or reference inside the referenced
  document does not resolve from it. Render a summary and link to its `fullSlug` (no locale prefix, as with `findLink`), or fetch the
  document itself.

## Rich text: `LocalessRichText` and `renderRichText`

Renders a `ContentRichText` field (TipTap JSON) to React elements. No TipTap at runtime; works in the browser, on the server and in Server
Components.

```tsx
import { LocalessRichText, renderRichText } from "@localess/react";

<LocalessRichText content={data.body} />
<article>{renderRichText(data.body)}</article>
```

To add a class or another attribute, keep the default element and use `attributes`, which works at every depth and in Server Components:

```tsx
<LocalessRichText
  content={data.body}
  attributes={{
    link: { className: 'link' },
    heading: ({ text }) => ({ id: text.toLowerCase().replaceAll(' ', '-') }),
    h1: { className: 'title' },
  }}
/>
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list). `className` (or `class`) is added to the one set in the editor, any other value replaces the
editor's, and `undefined` leaves the attribute out (`target: undefined`). A code block's attributes go on its `<pre>`, and a link's `href`
is checked like the editor's. A heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A type with an entry in
`components` ignores `attributes`. `LocalessReactRichTextAttributes` types the map.

Replace how a node or mark renders with `components`, a map of its type to a React component. The component gets plain props you can spread
onto an element, and applies at every depth (a list inside a list too):

```tsx
import { LocalessRichText, type LocalessReactRichTextComponents } from '@localess/react';

const components: LocalessReactRichTextComponents = {
  link: props => <a {...props} className="link" />,
  heading: ({ level, text, children }) => {
    const Tag = `h${level}` as const;
    return <Tag id={text.toLowerCase().replaceAll(' ', '-')}>{children}</Tag>;
  },
};

<LocalessRichText content={data.body} components={components} />;
```

| Type                         | Props besides `children`                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `link`                       | `href` (never empty, already checked), `target?`, `rel?`, `className?`                                              |
| `heading`                    | `level` (1 to 6), `text`: its plain text, for an anchor `id`                                                        |
| `h1` to `h6`                 | the same, for one level; used before `heading`                                                                      |
| `codeBlock`                  | `language?`, `text`: the code, for a syntax highlighter                                                             |
| `orderedList`                | `start?`, absent when the list starts at 1                                                                          |
| `text`                       | `text`, `marks?`: the formatting, which your component then applies itself                                          |
| `image`                      | `src` (never empty, already checked), `alt` (`''` for an image without one), `title?`, `asset?`: the asset it shows |
| `tableHeader`, `tableCell`   | `align?` (`'left'`, `'center'`, `'right'`), `colSpan?`, `rowSpan?`                                                  |
| every other node or mark     | none                                                                                                                |
| a type the SDK does not know | `attrs`: its stored attributes, as one object. Pick what you need; never spread it                                  |

`LocalessReactRichTextComponentProps['link']` types the props of a component you write in its own file. An empty value (`target: null`) is
left out. In a Server Component, a component that needs the browser (`onClick`, state) goes in a `'use client'` file; it can share the map
with server-side ones:

```tsx
'use client';

import type { LocalessReactRichTextComponentProps } from '@localess/react';

export function ExternalLink(props: LocalessReactRichTextComponentProps['link']) {
  const external = /^https?:/.test(props.href);
  return (
    <a
      {...props}
      onClick={event => {
        if (external && !confirm('You are leaving our site. Continue?')) event.preventDefault();
      }}
    />
  );
}
```

The playground's
[`rich-text` folder](https://github.com/localess/localess-js/tree/main/playgrounds/next-ssr/src/shared/components/rich-text) is a complete
example, for a rich text field and for parsed markdown: a link that asks in a `<dialog>` before a visitor leaves the site (rendered into
`<body>` with `createPortal`, since a `<p>` can't hold a dialog), a code block with its language as a caption, heading anchors and classes,
all set in one `SiteRichText` component that the pages use.
[`everyElement`](https://github.com/localess/localess-js/blob/main/playgrounds/next-ssr/src/shared/components/rich-text/every-element.tsx)
has a component for each node and mark to start from, and
[its page](https://github.com/localess/localess-js/blob/main/playgrounds/next-ssr/src/components/localess/rich-text-page.tsx) shows them
next to the default elements.

Supported: headings (h1 to h6), paragraphs, bold, italic, strikethrough, underline, ordered and unordered lists, inline code, code blocks,
blockquotes, horizontal rules and links. A link without a usable URL (empty, or `javascript:` and `data:` ones) renders as its text, without
calling your `link` component. `sanitizeUrl(url)` applies the same check to a URL you build yourself. An unknown node type is skipped, with
a warning in the console, unless you give a component for it.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```tsx
<LocalessRichText
  content={data.body}
  attributes={{ link: ({ href }) => (/^\/(?!\/)/.test(href) ? { target: undefined, rel: undefined } : {}) }}
/>
```

The pattern matches `/about`, and not `//example.com`, which is another site. A click then loads the page in full. For your router's link,
replace the element instead, here with Next.js:

```tsx
import Link from 'next/link';
import { LocalessRichText } from '@localess/react';

<LocalessRichText
  content={data.body}
  components={{
    link: ({ href, target, rel, children }) =>
      /^\/(?!\/)/.test(href) ? (
        <Link href={href}>{children}</Link>
      ) : (
        <a href={href} target={target} rel={rel}>
          {children}
        </a>
      ),
  }}
/>;
```

### Images of an asset

An image can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. Its
address is `resolveAsset(asset)`, so `defineLocaless` must have run where the rich text renders. To change the address, pass `assetLink`:

```tsx
import { LocalessRichText, resolveAsset } from '@localess/react';

<LocalessRichText content={data.body} assetLink={asset => resolveAsset(asset, { w: 1200, f: 'webp' })} />;
```

**In a Next.js Client Component** the server's `defineLocaless` does not count, and a function cannot be passed to it as a prop: render the
rich text in a Server Component, or give `LocalessRichText` an `assetLink` written in the client file. An image without an address renders
as its `alt` text, with a warning in the console.

A component for `image` gets that address as `src`, and `asset` with it, to build other sizes for a `srcSet`. An image that is alone in its
paragraph has no `<p>` around it, so the component can render a `<figure>`. `asset` is an object, not an attribute: take it out before you
spread the rest onto an `<img>`, `({ asset, ...props }) => <img {...props} />`.

### Markdown

A `markdown` field holds a string. Parse it with `@localess/richtext`, which you add to your `dependencies`, and render the document like a
rich text field, with the same `components` and `attributes`:

```tsx
import { LocalessRichText } from '@localess/react';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

<LocalessRichText content={parseMarkdownToRichText(data.text).doc} attributes={{ image: { loading: 'lazy' } }} />;
```

The document has the nodes of a rich text field, images, line breaks and tables included, but its images have a `src` and no `asset`. An
image without a usable URL renders as its `alt` text. Raw HTML in the source, other than `<u>` and `<br>`, shows as text.

## Assets: `resolveAsset`, `resolveAssetOriginal`, `resolveAssetDownload`

Build asset URLs with these functions, never by hand: the URL format belongs to the SDK. They use the `origin` and `spaceId` from
`defineLocaless()`.

```typescript
import { resolveAsset, resolveAssetDownload, resolveAssetOriginal } from '@localess/react';

resolveAsset(data.heroImage);
// {origin}/api/cdn/v1/spaces/{spaceId}/assets/{uri}

resolveAsset(data.heroImage, { w: 800, h: 600, f: 'webp', q: 90 });
// .../assets/{uri}?w=800&h=600&q=90&f=webp

resolveAsset(data.video, { w: 400, thumbnail: true }); // a frame of a video or animated image

resolveAssetOriginal(data.heroImage); // .../assets/{uri}/original: the uploaded bytes
resolveAssetDownload(data.brochure); // .../assets/{uri}/download: the uploaded bytes, as an attachment
```

`resolveAsset` always returns a rendition: a still image is re-encoded at its format's default quality even with no parameters. Only
`resolveAssetOriginal` returns the uploaded file unchanged. `resolveAssetOriginal` and `resolveAssetDownload` take no parameters; the API
rejects a transform parameter on them with `400`. The download keeps a non-ASCII file name (RFC 5987 `filename*`).

An empty asset field gives `''`, never a URL ending in `/null`: one left out (`undefined`), and one stored with no `uri`, as Localess served
an empty field until it began to leave it out. To render nothing for it, check `uri`, not the field: `data.image?.uri`.

A `ContentAsset` (`{ kind: 'asset', uri }`) has no alt text or dimensions. When the content was fetched with `resolveAsset: true` and
`assets` is passed down, `findAsset(assets, asset)` returns its metadata (`name`, `alt`, `width`, `height`, `size`, …), or `undefined` when
it is not there:

```tsx
const meta = findAsset(assets, data.image);
<img src={resolveAsset(data.image, { w: 800 })} alt={meta?.alt ?? ''} width={meta?.width} height={meta?.height} />;
```

### `AssetTransformParams`

| Param       | Type                                                      | Meaning                                                                                                                             |
| ----------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `w`         | `number`                                                  | Width in pixels. Alone, scales proportionally.                                                                                      |
| `h`         | `number`                                                  | Height in pixels. Alone, scales proportionally.                                                                                     |
| `q`         | `number`, 1 to 100                                        | Quality. On PNG it reduces the image to at most 256 colours. Omitted, each encoder uses its own default: JPEG and WebP 80, AVIF 50. |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'`                     | Output format.                                                                                                                      |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | Applies only when both `w` and `h` are set. Default `cover`, which crops; `inside` shrinks to fit without cropping.                 |
| `thumbnail` | `boolean`                                                 | First frame of an animated WebP or GIF, or a frame of a video (set `w` too).                                                        |

SVG files are returned unchanged; `w`, `h` and `f` are ignored for them.

These parameters do not exist: `download` and `f: 'original'` (removed in v4; the API rejects them with `400`). Use `resolveAssetDownload` /
`resolveAssetOriginal`. To resize without converting, leave `f` out: `{ w: 400 }`.

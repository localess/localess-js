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

References resolve one level deep: a referenced document's own references are not in the map. A deleted target is left out without an error,
and `findReference` returns `undefined` for it. The generic types `data` without checking it: check `_schema` when the field allows several
schemas.

## Assets: `resolveAsset`

An asset field holds `{ kind: 'asset', uri }`, not a URL. `resolveAsset(asset, params?)` builds the URL with the integration's client. It
fetches nothing, so it is cheap to call while rendering, in frontmatter or the template; it runs on the server only.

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

`content` takes the field value, a node, an array of nodes, or `null`/`undefined` (which render nothing). It supports headings, paragraphs,
bold, italic, strike, underline, code, lists, code blocks, blockquotes, horizontal rules and links. Link `href`s are sanitized: a
`javascript:` or `data:` URL becomes `''`. An unknown node type is skipped with a warning (none when `NODE_ENV === 'production'`), unless a
renderer handles it.

### Overriding a node or mark

`renderers` maps a node or mark type to a function that returns an HTML string. It gets `{ type, attrs, text, marks, content, children }`,
with `children` already rendered. Type the map with `LocalessRichTextRenderers<string>`:

```astro
---
import { escapeAttr, type LocalessRichTextRenderers, type LocalessSchemaProps } from '@localess/astro';
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import type { Article } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Article>;

const { data } = Astro.props;

const renderers: LocalessRichTextRenderers<string> = {
  paragraph: ({ children }) => `<p class="lead">${children}</p>`,
  link: ({ attrs, children }) => `<a class="link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>`,
};
---

<LocalessRichText content={data.body} renderers={renderers} />
```

What a renderer returns is trusted as is, so escape what you insert: `escapeHtml` for text, `escapeAttr` for attribute values, `sanitizeUrl`
for a URL. A link's `attrs.href` is already sanitized.

### Without the component

`renderRichTextToHtml(content, { renderers })` returns the HTML string, for an endpoint, an RSS feed or a `set:html` of your own; its
options are a `LocalessRichTextHtmlOptions`. `renderLocalessRichTextToHtml` is the same function under its older name.

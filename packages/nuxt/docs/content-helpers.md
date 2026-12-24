# Links, references, assets and rich text

The helpers here come from `@localess/vue`. `findLink`, `findReference`, `findAsset`, the rich text component and composables are
auto-imported; import the types.

## Links: `findLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. `findLink(links, link)` turns it into an href; Nuxt
auto-imports it. Fetch with `resolveLink: true` and pass `links` down to every nested block (`docs/components.md`); without them every
content link resolves to `/not-found`.

```vue
<!-- app/components/localess/Button.vue -->
<script setup lang="ts">
import type { LocalessSchemaProps } from '@localess/vue';
import type { Button } from '~~/.localess/localess';

const props = defineProps<LocalessSchemaProps<Button>>();
const href = computed(() => findLink(props.links, props.data.link));
</script>

<template>
  <NuxtLink :to="href" :target="props.data.link?.target">{{ props.data.label }}</NuxtLink>
</template>
```

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

### With the locale in the URL

The path has no locale prefix. When your URLs start with the locale, add it to content links only: a `url` link (`https://…`) and `'#'` stay
as they are.

```typescript
// app/utils/locale-href.ts
import { findLink, type ContentLink, type Links } from '@localess/vue';

export function localeHref(links: Links | undefined, link: ContentLink | undefined, locale: string | undefined): string {
  const href = findLink(links, link);
  return locale && link?.type === 'content' && href !== '#' ? `/${locale}${href}` : href;
}
```

Nuxt auto-imports it from `app/utils`: `localeHref(props.links, props.data.link, props.locale)`. `locale` is the locale the page was served
in. With `@nuxtjs/i18n`, pass the href of a `content` link through `useLocalePath()` instead, and leave the others alone.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true` the referenced documents are in `references`, and the
auto-imported `findReference(references, reference)` returns one, or `undefined` when the field is empty or the document is not there:

```typescript
import type { Author } from '~~/.localess/localess';

const author = computed(() => findReference<Author>(props.references, props.data.author));
// in the template: {{ author?.data?.name }}
```

It returns the whole document, whose type says that `data` may be missing: hence both `?.`.

They resolve one level deep: a referenced document's own references are not there.

A target that was deleted, or that is not published when you read published content, is left out without an error. So is a reference that
has no published version in the locale you read, such as a locale added to the space since: references do not fall back to the default
locale. `findReference` then returns `undefined`. The generic types `data` without checking it: check `_schema` when the field allows
several schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. In a component, build the URL with the auto-imported `resolveAsset()`: it fetches
nothing and needs no token. In a server route, which the module does not set up for rendering, use `useLocalessServerClient().assetLink()`:
it builds the same URLs.

```vue
<script setup lang="ts">
import type { LocalessSchemaProps } from '@localess/vue';
import type { Hero } from '~~/.localess/localess';

const props = defineProps<LocalessSchemaProps<Hero>>();
const meta = computed(() => findAsset(props.assets, props.data.image)); // fetched with resolveAsset: true
</script>

<template>
  <img
    v-if="props.data.image?.uri"
    :src="resolveAsset(props.data.image, { w: 1200, f: 'webp' })"
    :alt="meta?.alt ?? ''"
    :width="meta?.width"
    :height="meta?.height" />
</template>
```

- `resolveAsset(asset, params?)` returns a re-encoded rendition. Parameters: `w`, `h` (whole pixels, 1-8192), `q` (1-100), `f`
  (`'webp' | 'jpeg' | 'png' | 'avif'`), `fit` (`'cover' | 'contain' | 'inside' | 'outside' | 'fill'`, when both `w` and `h` are set),
  `thumbnail`. A value that is not a whole number in range throws a `TypeError`.
- `resolveAssetOriginal(asset)` returns the uploaded bytes; `resolveAssetDownload(asset)` makes the browser save the file. Neither takes
  parameters.
- Each gives `''` for an empty field: one left out, and one stored with no `uri`, as Localess served an empty field until it began to leave
  it out. To render nothing for it, check `uri`, as above.
- `resolveAsset: true` fills `assets` with each asset's `alt`, `width`, `height`, `size` and `type`.

## Rich text

A rich text field holds the editor's JSON (TipTap format). `LocalessRichText` renders it, with no TipTap at runtime:

```vue
<LocalessRichText :content="props.data.body" />
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined`. `LocalessRichTextInput`, from `@localess/vue`, types it,
for a component of yours that wraps `LocalessRichText`.

To add a class or another attribute, keep the default element and use `attributes`, which works at every depth:

```vue
<LocalessRichText
  :content="props.data.body"
  :attributes="{ link: { class: 'link' }, heading: ({ text }) => ({ id: text }), h1: { class: 'title' } }" />
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list). A `class`, `style` or listener is added to the one set in the editor, any other value replaces the
editor's, and `null` leaves the attribute out (`target: null`). A code block's attributes go on its `<pre>`, and a link's `href` is checked
like the editor's. A heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A type with an entry in
`components` ignores `attributes`. Styles scoped to your component do not reach this HTML: use a utility class, a global one, or `:deep()`.

To override a node or mark, map its type to a component in `components`. It applies at every depth, and gets plain props and its children in
the default slot. A link without a usable URL (empty, or `javascript:` and `data:` ones) renders as its text, without calling your `link`
component.

```vue
<!-- app/components/RichLink.vue -->
<script setup lang="ts">
const props = defineProps<{ href: string; target?: string; rel?: string }>();
const own = computed(() => props.href.startsWith('/') && !props.href.startsWith('//'));
</script>

<template>
  <NuxtLink v-if="own" :to="href" class="link"><slot /></NuxtLink>
  <NuxtLink v-else :to="href" :target="target" :rel="rel" class="link"><slot /></NuxtLink>
</template>
```

```vue
<script setup lang="ts">
import RichLink from '~/components/RichLink.vue';
import type { Article } from '~~/.localess/localess';

const props = defineProps<{ data: Article }>();
</script>

<template>
  <LocalessRichText :content="props.data.body" :components="{ link: RichLink }" />
</template>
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

Props you do not declare land on the root element. That is why the link above declares `target` and `rel`: without that, a link to your own
page keeps the editor's `target="_blank"`, and opens in a new tab. So declare `level` and `text` in a `heading`, and `language` and `text`
in a `codeBlock`, or set `inheritAttrs: false`.

The playground's [`rich-text` folder](https://github.com/localess/localess-js/tree/main/playgrounds/nuxt-ssr/app/components/rich-text) is a
complete example, for a rich text field and for parsed markdown: a link that asks in a `<dialog>` before a visitor leaves the site (in a
`<Teleport to="body">`, since a `<p>` can't hold a dialog), a code block with its language as a caption, heading anchors and classes, all
set in one `SiteRichText` component that the pages use.
[`everyElement`](https://github.com/localess/localess-js/blob/main/playgrounds/nuxt-ssr/app/utils/rich-text-elements.ts) has a component for
each node and mark to start from, and
[its page](https://github.com/localess/localess-js/blob/main/playgrounds/nuxt-ssr/app/components/localess/RichTextPage.vue) shows them next
to the default elements.

| Auto-imported                                | Returns                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| `useLocalessRichText(content, options?)`     | `ComputedRef<VNodeChild>`, re-rendered when `content` (a value, ref or getter) changes |
| `useLocalessRichTextHtml(content, options?)` | `ComputedRef<string>` of HTML, for `v-html`                                            |
| `renderRichText(content, options?)`          | VNodes, once                                                                           |
| `renderRichTextToHtml(content, options?)`    | an HTML string, once                                                                   |

`options` is `{ components?, attributes?, assetLink? }`. The HTML forms take string functions in `renderers` instead,
`({ children, attrs }) => string`, which must escape what they insert with `escapeHtml`, `escapeAttr` and `sanitizeUrl`, imported from
`@localess/vue`.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```vue
<LocalessRichText
  :content="props.data.body"
  :attributes="{ link: ({ href }) => (/^\/(?!\/)/.test(href) ? { target: null, rel: null } : {}) }" />
```

The pattern matches `/about`, and not `//example.com`, which is another site. A click then loads the page in full. For a `<NuxtLink>`,
replace the element instead: the example above.

### Images of an asset

An image can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. It
gets its address from `resolveAsset()`. To change the address, pass `assetLink`:

```vue
<template>
  <LocalessRichText :content="props.data.body" :asset-link="asset => resolveAsset(asset, { w: 1200, f: 'webp' })" />
</template>
```

The forms above use the same address, and take `assetLink` in their options. Only `renderRichTextToHtml` has no default: pass
`{ assetLink: resolveAsset }`. An image without an address renders as its `alt` text, with a warning in the console.

A component for `image` gets that address as `src`, and `asset` with it, to build other sizes for a `srcset`. An image that is alone in its
paragraph has no `<p>` around it, so the component can render a `<figure>`. Declare `asset` as a prop, or it lands on the root element.

### Markdown

A `markdown` field holds a string. Parse it with `@localess/richtext`, which you add to your `dependencies`, and render the document like a
rich text field, with the same `components` and `attributes`:

```vue
<script setup lang="ts">
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

const text = computed(() => parseMarkdownToRichText(props.data.text).doc);
</script>

<template>
  <LocalessRichText :content="text" :attributes="{ image: { loading: 'lazy' } }" />
</template>
```

The document has the nodes of a rich text field, images, line breaks and tables included, but its images have a `src` and no `asset`. An
image without a usable URL renders as its `alt` text. Raw HTML in the source, other than `<u>` and `<br>`, shows as text.

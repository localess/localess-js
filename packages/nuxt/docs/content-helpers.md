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
  <NuxtLink :to="href" :target="props.data.link.target">{{ props.data.label }}</NuxtLink>
</template>
```

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

The path has no locale prefix: with `@nuxtjs/i18n`, pass it through `useLocalePath()`.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true` the referenced documents are in `references`, and the
auto-imported `findReference(references, reference)` returns one, or `undefined` when the field is empty or the document is not there:

```typescript
import type { Author } from '~~/.localess/localess';

const author = computed(() => findReference<Author>(props.references, props.data.author));
```

They resolve one level deep: a referenced document's own references are not there. A deleted target is left out without an error, and
`findReference` returns `undefined` for it. The generic types `data` without checking it: check `_schema` when the field allows several
schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. In a component, build the URL with the auto-imported `useLocalessAssets()`: it
fetches nothing and needs no token, so it works with `serverToken` alone. The server client's `assetLink` builds the same URLs.

```vue
<script setup lang="ts">
import type { LocalessSchemaProps } from '@localess/vue';
import type { Hero } from '~~/.localess/localess';

const props = defineProps<LocalessSchemaProps<Hero>>();
const assets = useLocalessAssets();
const meta = computed(() => findAsset(props.assets, props.data.image)); // fetched with resolveAsset: true
</script>

<template>
  <img
    v-if="props.data.image?.uri"
    :src="assets.assetLink(props.data.image, { w: 1200, f: 'webp' })"
    :alt="meta?.alt ?? ''"
    :width="meta?.width"
    :height="meta?.height" />
</template>
```

- `assetLink(asset, params?)` returns a re-encoded rendition. Parameters: `w`, `h` (whole pixels, 1-8192), `q` (1-100), `f`
  (`'webp' | 'jpeg' | 'png' | 'avif'`), `fit` (`'cover' | 'contain' | 'inside' | 'outside' | 'fill'`, when both `w` and `h` are set),
  `thumbnail`. A value that is not a whole number in range throws a `TypeError`.
- `assetOriginalLink(asset)` returns the uploaded bytes; `assetDownloadLink(asset)` makes the browser save the file. Neither takes
  parameters.
- Each gives `''` for an empty field: one left out, and one stored with no `uri`, as Localess served an empty field until it began to leave
  it out. To render nothing for it, check `uri`, as above.
- `resolveAsset: true` fills `assets` with each asset's `alt`, `width`, `height`, `size` and `type`.

## Rich text

A rich text field holds the editor's JSON (TipTap format). `LocalessRichText` renders it, with no TipTap at runtime:

```vue
<LocalessRichText :content="props.data.body" />
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined`.

To override a node or mark, map its type to a component in `renderers`. The component gets the node's fields as props (`type`, `attrs`,
`text`, `marks`) and its children in the default slot. A link's `attrs.href` is already sanitized (`javascript:` and `data:` URLs arrive as
`''`).

```vue
<!-- app/components/RichLink.vue -->
<script setup lang="ts">
defineProps<{ attrs?: { href?: string; target?: string } }>();
</script>

<template>
  <NuxtLink :to="attrs?.href" :target="attrs?.target"><slot /></NuxtLink>
</template>
```

```vue
<script setup lang="ts">
import RichLink from '~/components/RichLink.vue';
</script>

<template>
  <LocalessRichText :content="props.data.body" :renderers="{ link: RichLink }" />
</template>
```

Declare the props the component uses, or set `inheritAttrs: false`, so the rest do not land on its root element.

| Auto-imported                                | Returns                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| `useLocalessRichText(content, options?)`     | `ComputedRef<VNodeChild>`, re-rendered when `content` (a value, ref or getter) changes |
| `useLocalessRichTextHtml(content, options?)` | `ComputedRef<string>` of HTML, for `v-html`                                            |
| `renderRichText(content, options?)`          | VNodes, once                                                                           |
| `renderRichTextToHtml(content, options?)`    | an HTML string, once                                                                   |

The HTML forms take string renderers, `({ children, attrs }) => string`, which must escape what they insert with `escapeHtml`, `escapeAttr`
and `sanitizeUrl`, imported from `@localess/vue`.

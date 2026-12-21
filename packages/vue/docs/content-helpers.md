# Links, references, assets and rich text

## Links: `findLink`

A link field holds `{ kind: 'link', type: 'content' | 'url', target, uri }`. `findLink(links, link)` turns it into an href. Fetch with
`resolveLink: true` and pass `links` down to the component (`docs/components.md`); without them every content link resolves to `/not-found`.

```vue
<script setup lang="ts">
import { findLink, localessEditable, type LocalessSchemaProps } from '@localess/vue';
import type { Button } from '../../.localess/localess';

const props = defineProps<LocalessSchemaProps<Button>>();
</script>

<template>
  <a v-bind="localessEditable(props.data)" :href="findLink(props.links, props.data.link)" :target="props.data.link.target">
    {{ props.data.label }}
  </a>
</template>
```

| `link.type` | Returns                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `'content'` | `'/' + links[uri].fullSlug`; `'/not-found'` when the target is not in `links`; `'#'` when it has no `uri` (an empty field) |
| `'url'`     | the URL as written; `'#'` when it is missing or a `javascript:`, `data:` or `vbscript:` URL                                |

The path has no locale prefix: add your router's, and use `<RouterLink>` for internal links if you route on the client.

## References: `findReference`

A reference field holds `{ kind: 'reference', uri }`. With `resolveReference: true`, the referenced documents are in `references`, and
`findReference(references, reference)` returns one, or `undefined` when the field is empty or the document is not there:

```typescript
import { findReference } from '@localess/vue';
import type { Author } from '../../.localess/localess';

const author = findReference<Author>(props.references, props.data.author);
```

```vue
<LocalessComponent
  v-if="author?.data"
  :data="author.data"
  :links="props.links"
  :references="props.references"
  :assets="props.assets"
  :locale="props.locale" />
```

References resolve one level deep: a referenced document's own references are not in the map. A deleted target is left out without an error,
and `findReference` returns `undefined` for it. The generic types `data` without checking it: check `_schema` when the field allows several
schemas.

## Assets

An asset field holds `{ kind: 'asset', uri }`, not a URL. Build the URL with `useLocalessAssets()`: it fetches nothing, so it is cheap to
call while rendering, and it needs no token, so it works when the plugin has none. The client's `assetLink` builds the same URLs.

```vue
<script setup lang="ts">
import { findAsset, useLocalessAssets, type LocalessSchemaProps } from '@localess/vue';
import type { Hero } from '../../.localess/localess';

const props = defineProps<LocalessSchemaProps<Hero>>();
const assets = useLocalessAssets();
const meta = findAsset(props.assets, props.data.image); // fetched with resolveAsset: true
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
- `resolveAsset: true` fills `assets` with each asset's `alt`, `width`, `height`, `size`, `type` and more.

## Rich text

A rich text field holds the editor's JSON (TipTap format). Render it with `LocalessRichText`, built on `@localess/richtext`, with no TipTap
at runtime:

```vue
<LocalessRichText :content="props.data.body" />
```

`content` takes the field value, a node, an array of nodes, or `null`/`undefined` (which render nothing).

### Overriding a node or mark

`renderers` maps a node or mark type to a Vue component. It gets the node's fields as props (`type`, `attrs`, `text`, `marks`) and its
children in the default slot:

```vue
<!-- RichLink.vue -->
<script setup lang="ts">
defineProps<{ attrs?: { href?: string; target?: string } }>();
</script>

<template>
  <RouterLink v-if="attrs?.href?.startsWith('/')" :to="attrs.href"><slot /></RouterLink>
  <a v-else :href="attrs?.href" :target="attrs?.target"><slot /></a>
</template>
```

```vue
<LocalessRichText :content="props.data.body" :renderers="{ link: RichLink }" />
```

Declare the props the component uses, or set `inheritAttrs: false`, so the others do not land on its root element as attributes. A link's
`attrs.href` is already sanitized: a `javascript:` or `data:` URL arrives as `''`. `LocalessVueRichTextRenderers` types the map.

### Other forms

| Export                                       | Returns                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| `useLocalessRichText(content, options?)`     | `ComputedRef<VNodeChild>`, re-rendered when `content` (a value, ref or getter) changes |
| `useLocalessRichTextHtml(content, options?)` | `ComputedRef<string>` of HTML, for `v-html`                                            |
| `renderRichText(content, options?)`          | VNodes, once, for a render function: `h('article', renderRichText(data.body))`         |
| `renderRichTextToHtml(content, options?)`    | an HTML string, once                                                                   |

The HTML forms take string renderers, `({ children, attrs }) => string`, which must escape what they insert: `escapeHtml` for text,
`escapeAttr` for attribute values, `sanitizeUrl` for a URL. All three are exported. `LocalessVueRichTextOptions` is `{ renderers? }` for the
VNode forms.

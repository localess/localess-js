# Schema components

## Registering them

Name the folder of your schema components; the module reads no folder until you do:

```typescript
localess: {
  componentsDir: '~/components/localess', // that is app/components/localess/
}
```

Every `.vue` file in it is registered, subfolders included, for the schema whose **type name** its file name gives: `schemaTypeName` turns
`-`, `_` and `.` into word breaks and starts each word upper case, as Localess names a schema's types. So any naming convention works, with
no option to set:

| File                                                            | Serves the schema ids                                    |
| --------------------------------------------------------------- | -------------------------------------------------------- |
| `HeroBanner.vue`, `hero-banner.vue`, `sections/hero_banner.vue` | `HeroBanner`, `hero-banner`, `hero_banner`, `heroBanner` |
| `page.vue`, `Page.vue`                                          | `Page`, `page`                                           |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept: `HTMLBlock.vue` serves
`HTMLBlock`, not `html-block` (`HtmlBlock`). In `nuxt dev` the registry is rebuilt when a file is added or removed.

- `componentsDir` takes Nuxt's aliases (`~` or `@` for the app folder, `~~` for the project root), a path from the project root, or an
  absolute path.
- Files Nuxt ignores (its `ignore` option, and files whose name starts with `-`) and Histoire stories (`*.story.vue`) are skipped. Every
  other `.vue` file in the folder is registered, so keep components that are not schemas elsewhere.
- Nuxt's suffixes are dropped from the name: `Map.client.vue` serves `Map`, and renders on the client only, with an empty placeholder on the
  server, as Nuxt renders it. A `.server.vue` (or `.island.vue`) file is not registered, and the build warns: a server component renders
  through Nuxt islands only.
- The folder's files are not Nuxt components: they are left out of Nuxt's auto-imports, so a schema file named `RichText.vue` does not
  replace `LocalessRichText`. Render them with `LocalessComponent`.
- Two files with one name (`blocks/Hero.vue` and `sections/hero.vue`): the first in path order is kept, and the build warns, naming both.

### By hand: `components`

Map a schema id to a path relative to `componentsDir`, or to the project root without one; `#Name` takes a named export. An entry always
wins over a file with its name, without a warning, and the build fails when the path does not exist. Without `componentsDir`, `components`
is the whole registry.

```typescript
localess: {
  components: {
    Page: 'blocks/CustomPage.vue',
    Hero: 'blocks/Hero.vue#HeroBlock',
  },
}
```

### A fallback: `fallbackComponent`

A block whose schema has no component renders the "No component for schema …" message, which a schema added in Localess after the site was
built would show to visitors. Give the module a component to render instead, as a path like a `components` entry: relative to
`componentsDir`, where the file may be too, with no alias such as `~`. `#Name` takes a named export:

```typescript
localess: {
  fallbackComponent: 'Fallback.vue',
}
```

It receives the same props as a schema component (`data`, `links`, `references`, `assets`, `locale`). It is never registered for a schema,
and the build fails when it does not exist.

`fallbackComponent: false` renders nothing for such a block, and logs no warning. To keep the message for the people who edit the site, set
`false` in the public build only.

### DevTools

In `nuxt dev`, Nuxt DevTools has a **Localess** tab: the origin and space, whether `token` is set (never its value), the `componentsDir`,
and every file and `components` entry with the schema name it serves, with files left out by a collision, or as server components, marked
"not registered". When a block renders "No component for schema …", that table shows why. Turn it off with `devtools: false`; it is never in
a production build.

## Rendering a page: `LocalessDocument`

Auto-imported. Takes a whole `Content` response, renders its `data` through the registry, and applies the Visual Editor's live edits when
`enableSync` is on (`docs/visual-editor.md`).

```vue
<LocalessDocument v-if="content" :document="content" />
```

It passes the response's `links`, `references`, `assets` and `locale` to the root component, and when `document` changes on a client-side
navigation it renders and follows the new document.

## One block: `LocalessComponent`

Auto-imported. Renders the component registered for `data._schema`, with these props:

| Prop         | What it is                                 |
| ------------ | ------------------------------------------ |
| `data`       | the block                                  |
| `links`      | `content.links`, for `findLink`            |
| `references` | `content.references`, referenced documents |
| `assets`     | `content.assets`, asset metadata           |
| `locale`     | `content.locale`, the locale served        |

It adds `data-ll-id` and `data-ll-schema` to the component's root element, so the editor can select the block. A schema with no component
renders `fallbackComponent` if you set one, nothing if it is `false`, or else a message naming the schema, also logged as a warning. The
fallback and the message get the same attributes, so an editor can select that block too.

## A schema component

Receives the same five props. Type them with `LocalessSchemaProps<T>` from `@localess/vue`, and pass `links`, `references`, `assets` and
`locale` on to every nested `LocalessComponent`: a nested block without `links` resolves every content link to `/not-found`.

```vue
<!-- app/components/localess/Page.vue -->
<script setup lang="ts">
import type { LocalessSchemaProps } from '@localess/vue';
import type { Page } from '~~/.localess/localess';

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <main>
    <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>

    <LocalessComponent
      v-for="block in props.data.body"
      :key="block._id"
      :data="block"
      :links="props.links"
      :references="props.references"
      :assets="props.assets"
      :locale="props.locale" />

    <LocalessRichText v-if="props.data.content" :content="props.data.content" />
  </main>
</template>
```

`LocalessComponent`, `LocalessRichText` and `localessEditableField` need no import.

## Editor attributes

Auto-imported, bound with `v-bind`; they do nothing outside the Visual Editor.

| Function                         | Returns                              | Put it on                                                   |
| -------------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| `localessEditable(data)`         | `{ 'data-ll-id', 'data-ll-schema' }` | an element that renders a block outside `LocalessComponent` |
| `localessEditableField<T>(name)` | `{ 'data-ll-field': name }`          | the element that renders one field                          |

With a type argument, a misspelled field name fails to compile.

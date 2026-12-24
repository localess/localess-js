# Rendering content

## `LocalessDocument`: a page

Takes a whole `Content` response, renders its `data` through the registry, and applies the Visual Editor's live edits to it when sync is on
(`docs/visual-editor.md`).

```vue
<script setup lang="ts">
import { LocalessDocument, type Content } from '@localess/vue';

defineProps<{ content: Content }>();
</script>

<template>
  <LocalessDocument :document="content" />
</template>
```

- It passes `document.links`, `references`, `assets` and `locale` to the root component.
- When the `document` prop changes (a client-side navigation that reuses the component), it renders the new document and follows its edits.
- Without `document.data` it logs an error and renders a message.
- Props type: `LocalessDocumentProps`.

## `LocalessComponent`: one block

Looks the block's `_schema` up in the registry and renders that component with these props:

| Prop         | Type          | What it is                                                 |
| ------------ | ------------- | ---------------------------------------------------------- |
| `data`       | `ContentData` | The block                                                  |
| `links`      | `Links`       | `content.links`: the link targets, for `findLink`          |
| `references` | `References`  | `content.references`: referenced documents                 |
| `assets`     | `Assets`      | `content.assets`: asset metadata                           |
| `locale`     | `string`      | `content.locale`: the locale served, for dates and numbers |

It adds `data-ll-id` and `data-ll-schema` to the component's root element, so the editor can select the block. A schema with no component
renders `fallbackComponent` if you set one, nothing if it is `false`, or else a message naming the schema, also logged as a warning. The
fallback and the message get the same attributes, so an editor can select that block too. The fallback gets the same five props, so it can
show `data._schema`. Props type: `LocalessComponentProps`.

## A schema component

A registered component receives the same five props. Type them with `LocalessSchemaProps<T>`, where `T` is the schema's type, and pass
`links`, `references`, `assets` and `locale` on to every nested `LocalessComponent`: a nested block that does not get `links` resolves every
content link to `/not-found`.

```vue
<!-- src/components/localess/Page.vue -->
<script setup lang="ts">
import { LocalessComponent, LocalessRichText, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import type { Page } from '../../../.localess/localess';

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <main v-bind="localessEditable(props.data)">
    <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>

    <LocalessComponent
      v-for="block in props.data.body"
      :key="block._id"
      :data="block"
      :links="props.links"
      :references="props.references"
      :assets="props.assets"
      :locale="props.locale" />

    <div v-if="props.data.content" v-bind="localessEditableField<Page>('content')">
      <LocalessRichText :content="props.data.content" />
    </div>
  </main>
</template>
```

`LocalessComponent` already marks the component's root element with `data-ll-id` and `data-ll-schema`. `localessEditable` here repeats them
on `<main>`, which matters only when the root is a fragment or a wrapper you want selected instead.

## Editor attributes

Both are plain functions returning attribute objects; bind them with `v-bind`.

| Function                         | Returns                                                      | Put it on                          |
| -------------------------------- | ------------------------------------------------------------ | ---------------------------------- |
| `localessEditable(data)`         | `{ 'data-ll-id': data._id, 'data-ll-schema': data._schema }` | the element that renders a block   |
| `localessEditableField<T>(name)` | `{ 'data-ll-field': name }`                                  | the element that renders one field |

```vue
<button v-bind="localessEditable(props.data)" type="button">
  <span v-bind="localessEditableField<Button>('label')">{{ props.data.label }}</span>
</button>
```

With a type argument, `localessEditableField<Button>('lable')` fails to compile. The attributes do nothing outside the Visual Editor, so
they stay in production markup.

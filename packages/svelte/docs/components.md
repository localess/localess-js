# Rendering content: `LocalessDocument`, `LocalessComponent`

A document's `data` is a tree of blocks; each block's `_schema` names the schema it was written with. The registry of `defineLocaless()`
(`docs/setup.md`) maps each schema to a component, and two components render the tree with it:

|                                   | `LocalessDocument`                        | `LocalessComponent`                      |
| --------------------------------- | ----------------------------------------- | ---------------------------------------- |
| Renders                           | a whole fetched document: `document.data` | one block                                |
| Use it for                        | the page                                  | nested blocks, inside a schema component |
| Live edits from the Visual Editor | applied, for its own document             | none of its own                          |

## `<LocalessDocument document={content} />`

```svelte
<script lang="ts">
  import { LocalessDocument } from '@localess/svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<LocalessDocument document={data.content} />
```

It renders `document.data` through `LocalessComponent` and passes the document's `links`, `references`, `assets` and `locale` down. With
`enableSync`, inside the Visual Editor, it applies the `input` and `change` events whose `documentId` is its `document.id`, so a page that
renders several documents (a page and a shared header) gets each document's own edits. When `document` changes, as on a client-side
navigation that reuses the page, it renders the new one. A document without `data` renders an inline message and logs an error.

## `<LocalessComponent data={block} />`

Looks up `data._schema` in the registry and renders that component with `data`, `links`, `references`, `assets` and `locale`. A schema with
no component renders `fallbackComponent` with the same props, nothing when it is `false`, or without one a message naming the schema ("No
component for schema **teaser-card**. Add a **TeaserCard** component to `componentsDir`, or register one for **teaser-card** in
`components`."), with the `data-ll-*` attributes, so an editor can click it to select the block. It also logs the message as a console
warning, once per schema.

```svelte
{#each data.body ?? [] as item (item._id)}
  <LocalessComponent data={item} {links} {references} {assets} {locale} />
{/each}
```

## Writing a schema component

Type the props with `LocalessSchemaProps<T>`, `T` being the schema's generated type, mark the root element with
`{...localessEditable(data)}`, and pass the maps on to nested blocks:

```svelte
<!-- src/lib/components/localess/Page.svelte -->
<script lang="ts">
  import { LocalessComponent, localessEditable, localessEditableField, type LocalessSchemaProps } from '@localess/svelte';
  import type { Page } from '../../../../.localess/localess';

  let { data, links, references, assets, locale }: LocalessSchemaProps<Page> = $props();
</script>

<main {...localessEditable(data)}>
  <h1 {...localessEditableField<Page>('title')}>{data.title}</h1>
  {#each data.body ?? [] as item (item._id)}
    <LocalessComponent data={item} {links} {references} {assets} {locale} />
  {/each}
</main>
```

| Prop         | Type                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| `data`       | `T`                                                                       |
| `links`      | `Links \| undefined`, for `findLink`                                      |
| `references` | `References \| undefined`, for `findReference`                            |
| `assets`     | `Assets \| undefined`, for `findAsset`                                    |
| `locale`     | `string \| undefined`: `content.locale`, for formatting dates and numbers |

**Mark the root element yourself.** `LocalessComponent` passes `data-ll-id` and `data-ll-schema` to the component as props, and a Svelte
component puts no prop on an element by itself. Without `{...localessEditable(data)}` on the root, the Visual Editor cannot select the
block.

A block that forgets to pass `links`, `references` or `assets` on leaves its nested blocks without them: `findLink` then returns
`/not-found`.

## Editor attributes

The Visual Editor selects a block by its `data-ll-id`, reads its schema from `data-ll-schema`, and selects a field by `data-ll-field`. They
render with sync on or off, and do nothing outside the editor.

- **`{...localessEditable(block)}`** is a function returning `{ 'data-ll-id': block._id, 'data-ll-schema': block._schema }`: spread it onto
  the block's root element. The attributes are in the server-rendered HTML, and follow the block when it changes. Until 5.0.0 it was an
  action, `use:localessEditable`, which set them only once the page hydrated.
- **`{...localessEditableField<Page>('title')}`** is a function returning `{ 'data-ll-field': 'title' }`: spread it onto the element that
  shows the field. The name is checked against `Page`'s fields (without `_id` and `_schema`), so a misspelled field does not compile.

`LocalessComponentProps` and `LocalessDocumentProps` are the props of the two components themselves; type your own components with
`LocalessSchemaProps`.

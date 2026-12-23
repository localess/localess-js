# Rendering content: `LocalessDocument`, `LocalessComponent`

A Localess document's `data` is a tree of blocks; each block names its schema in `_schema`. `LocalessComponent` looks the schema up in the
registry the integration built from your `.astro` files, and renders the component it finds. The components are `.astro` files, so each has
its own import path and a default export; they cannot come from `@localess/astro` itself:

```astro
---
import LocalessComponent from '@localess/astro/LocalessComponent.astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
---
```

## `<LocalessDocument document={content} />`

Renders a whole document: the page's entry point. Its one prop, `document`, is the `Content` you fetched (`docs/fetching.md`). It renders
`document.data` through `LocalessComponent` and passes `document.links`, `document.references`, `document.assets` and `document.locale`
along. It throws when `document.data` is missing.

## `<LocalessComponent data={block} />`

Renders one block, for the nested blocks of a schema component. Props (`LocalessComponentProps`):

| Prop                            | Type                            |                                                                     |
| ------------------------------- | ------------------------------- | ------------------------------------------------------------------- |
| `data`                          | `ContentData`                   | The block, with `_id` and `_schema`. Required: it throws without it |
| `links`, `references`, `assets` | `Links`, `References`, `Assets` | The document's maps, passed on to the component                     |
| `locale`                        | `string`                        | The locale the content was fetched in                               |
| any other prop                  |                                 | Passed on to the component                                          |

The component it renders gets `data`, `links`, `references`, `assets`, `locale`, your other props, and the editor attributes `data-ll-id`
and `data-ll-schema` as props.

A schema with no component never fails the page: a block whose schema was added in Localess after the site was built must still render.
`LocalessComponent` renders a message naming the schema and the component it needs, and logs it as a warning once per schema, or renders
your fallback component, or nothing with `fallbackComponent: false`.

## The component registry

Name the folder of your schema components with `componentsDir`; unset, no folder is read. Every `.astro` file in it, subfolders included,
serves the schema whose **type name** its file name gives: `schemaTypeName` (exported by `@localess/astro`) turns `-`, `_` and `.` into word
breaks and starts each word upper case, as Localess names a schema's types. Any naming convention works, with no option to set:

| File                                                                     | Serves the schema ids                                        |
| ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `HeroSection.astro`, `hero-section.astro`, `sections/hero_section.astro` | `HeroSection`, `hero-section`, `hero_section`, `heroSection` |
| `page.astro`, `Page.astro`                                               | `Page`, `page`                                               |

Localess refuses two schema ids with one type name, so a match is never ambiguous. The case inside a word is kept: `HTMLBlock.astro` serves
`HTMLBlock`, not `html-block` (`HtmlBlock`).

Only `.astro` files are read. A React, Vue or Svelte component rendered through `LocalessComponent` cannot take a `client:*` directive, so
it would never hydrate: wrap it in an `.astro` file that renders it with the directive you need.

```js
localess({
  // ...
  componentsDir: 'src/components/localess',
});
```

### `components`: components registered by hand

Map a schema id to a component path, relative to `componentsDir`, or to the project root without one; `.astro` may be left out:

```js
localess({
  // ...
  componentsDir: 'src/components/localess',
  components: { HeroSection: 'sections/Hero' }, // src/components/localess/sections/Hero.astro
});
```

- An entry always wins over a file with its name, without a warning.
- A path that does not resolve fails the build.
- Without `componentsDir`, `components` is the whole registry.

### Collisions

Two files with one name (`blocks/Hero.astro` and `sections/hero.astro`), or two `components` entries (`hero` and `Hero`), collide: the first
in path order is registered, and a warning names the schema name, the one used and the one ignored. Rename one; a schema has one component.

## Writing a schema component

```astro
---
// src/components/localess/Page.astro
import { localessEditable, localessEditableField, type LocalessSchemaProps } from '@localess/astro';
import LocalessComponent from '@localess/astro/LocalessComponent.astro';
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import type { Page } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Page>;

const { data, links, references, assets, locale } = Astro.props;
---

<main {...localessEditable(data)}>
  <h1 {...localessEditableField<Page>('title')}>{data.title}</h1>
  {data.body?.map(block => (
    <LocalessComponent data={block} links={links} references={references} assets={assets} locale={locale} />
  ))}
  {data.content && <LocalessRichText content={data.content} />}
</main>
```

- **Type `Props` with `LocalessSchemaProps<T>`**, `T` the schema's generated type. It has `data: T`, optional `links`, `references`,
  `assets` and `locale`, and any other prop. (`LocalessComponentProps` types `LocalessComponent` itself.)
- **Spread `localessEditable(data)` on the root element.** `LocalessComponent` passes the editor attributes as props, and an Astro prop
  reaches the HTML only where you put it. Without them the Visual Editor cannot select the block, and `livePreview` cannot patch it.
- **Pass `links`, `references`, `assets` and `locale` to every nested `LocalessComponent`**, so blocks at any depth can resolve links and
  format for the locale.
- **Never fetch in a component.** The page fetched everything; links, references and assets come with it (`docs/content-helpers.md`).

## Editor attributes

| Helper                           | Returns                                                      | Put it on                              |
| -------------------------------- | ------------------------------------------------------------ | -------------------------------------- |
| `localessEditable(data)`         | `{ 'data-ll-id': data._id, 'data-ll-schema': data._schema }` | the root element of a schema component |
| `localessEditableField<T>(name)` | `{ 'data-ll-field': name }`                                  | the element that shows that field      |

Spread them (`{...localessEditable(data)}`). They are plain attributes, harmless when the Visual Editor is off.
`localessEditableField<Page>('title')` checks the name against `Page`'s fields.

## Fallback component

```js
localess({
  // ...
  componentsDir: 'src/components/localess',
  fallbackComponent: 'Fallback', // src/components/localess/Fallback.astro
});
```

A block whose schema has no component renders a message, which editors can select, and logs it as a warning once per schema: "No component
for schema **teaser-card**. Add a **TeaserCard** component to `componentsDir`, or register one for **teaser-card** in `components`." With
`fallbackComponent`, a path resolved like a `components` entry, your component renders instead, with no warning. It gets the same props as a
schema component: type it with `LocalessSchemaProps`, and put `localessEditable(data)` on its element so an author can select the block in
the Visual Editor. It is never registered for a schema, even inside `componentsDir`, and a path that does not resolve fails the build.
Either way the page renders: a schema added in Localess after the build never fails it.

`fallbackComponent: false` renders nothing for such a block, and logs no warning. To keep the message for the people who edit the site, set
`false` in the public build only.

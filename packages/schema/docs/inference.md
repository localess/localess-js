# Inferring content types

The definitions are the types: no build step and no generated file.

| Type                  | Gives                                                                      |
| --------------------- | -------------------------------------------------------------------------- |
| `InferContent<S, C>`  | the content type of one schema definition `S`, resolved against config `C` |
| `InferContentData<C>` | the union of the content types of every `root` schema in `C`               |
| `InferEnum<E>`        | the values of an enum definition as a literal union                        |

```ts
import type { InferContent, InferContentData, InferEnum } from '@localess/schema';
import type { config } from './schemas';
import type { ButtonType } from './schemas/button-type';
import type { Page } from './schemas/page';

export type PageContent = InferContent<typeof Page, typeof config>;
// { _id: string; _schema: 'Page'; title: string; body?: ContentRichText;
//   buttons?: { _id: string; _schema: 'Button'; label: string; type?: 'primary' | 'secondary'; icon?: ContentAsset }[] }

export type AnyDocument = InferContentData<typeof config>; // every root schema's type, as a union
export type ButtonKind = InferEnum<typeof ButtonType>; // 'primary' | 'secondary'
```

Import the schemas with `import type`: `typeof` works on a type-only import, and it keeps the schema code out of the app. `@localess/schema`
then stays a dev dependency, unless app code reads a definition at run time ([api-reference.md](api-reference.md#what-a-definition-holds)).

A plain `import { Page }` used only in `typeof` is dropped by TypeScript, unless `verbatimModuleSyntax` is on: then it stays, and so would
the schema files and the `@localess/schema` functions they call. The `define*` functions are marked free of side effects, so Vite (Rollup,
Rolldown) still leaves them out of the bundle; other bundlers, such as esbuild, may not. To catch a plain import, turn on
typescript-eslint's `consistent-type-imports` in the config block for your TypeScript files:

```js
// eslint.config.js
rules: { '@typescript-eslint/consistent-type-imports': 'error' },
```

It reports an import used only as a type ("All imports in the declaration are only used as types"), and `npx eslint --fix` rewrites it to
`import type`.

An enum value's `name` is the label editors see in Localess; content holds only the `value`. Map values to the labels your site shows (or to
translation keys on a multilingual site). A `Record` keyed by `InferEnum` fails to compile when a value is added or removed:

```ts
const BUTTON_KIND_LABELS: Record<ButtonKind, string> = { primary: 'Primary', secondary: 'Secondary' };
```

Every inferred type has `_id: string` and `_schema`, the schema id as a literal, so a union can be narrowed on `_schema`. `required: true`
fields are non-optional, except `deprecated` ones, which an editor may have emptied, and those that only deprecated schemas or enum values
could fill ([Deprecating](defining.md#deprecating)); the rest are optional. Deprecated schemas and values stay in the types.

The inferred type is what the schema allows now; the client does not check content against it. Until every document has been updated (see
[Changing a schema that has content](defining.md#changing-a-schema-that-has-content)), one saved before a field became `required` can lack
it, and one saved before an enum value was removed can still hold that value. Keep a guard where you render such a field until then:

```ts
const label = data.type && (BUTTON_KIND_LABELS[data.type] ?? data.type);
```

## With a framework package

Pass the inferred type where the framework package takes a content type. With `@localess/react`:

```tsx
import type { LocalessSchemaProps } from '@localess/react';
import { client } from './localess'; // your localessClient()
import type { InferContent } from '@localess/schema';
import type { config } from './schemas';
import type { Button } from './schemas/button';
import type { Page } from './schemas/page';

type PageContent = InferContent<typeof Page, typeof config>;
type ButtonContent = InferContent<typeof Button, typeof config>;

const content = await client.getContentBySlug<PageContent>('home', { locale: 'en' });

export default function ButtonBlock({ data }: LocalessSchemaProps<ButtonContent>) {
  return <button data-kind={data.type}>{data.label}</button>;
}
```

Next.js App Router server code imports `LocalessSchemaProps` from `@localess/react/rsc` instead.

### Rendering a field's blocks: registry or `switch`

A `schema`/`schemas` field's blocks can be rendered two ways:

- **Through the registry:** `LocalessComponent` picks the registered component by `_schema` at runtime and adds the Visual Editor
  attributes, so a page never needs to know which blocks it holds. A block with no registered component gets the fallback component, or an
  inline message without one.
- **With a `switch` you control:** narrow the union on `_schema` and handle every case yourself. The `satisfies never` default makes a
  `node` added to the field in code a compile error, and its `return null` renders nothing for a block the types don't know at run time: one
  of a `node` an editor's field got in Localess after your app was built, or one served before a document was saved again. Spread
  `localessEditable(block)` on each block's root, which `LocalessComponent` would do for you, so the Visual Editor can still select it:

```tsx
type Block = NonNullable<PageContent['body']>[number];

function PageBlock({ block }: { block: Block }) {
  switch (block._schema) {
    case 'Hero':
      return <h1 {...localessEditable(block)}>{block.title}</h1>;
    case 'Button':
      return <button {...localessEditable(block)}>{block.label}</button>;
    default:
      block satisfies never;
      return null;
  }
}
```

## When a reference does not resolve

- An `option`/`options` whose `source` is not in the config infers `string` / `string[]`, as `localess type generate` does.
- `InferEnum` of an enum with no `values` is `string`.
- A `schema`/`schemas` field with an empty `schemas` list (a `validate()` error) infers `{ _id: string; _schema: string }`, or an array of
  it.
- `InferContentData` of a config with no `root` schema is `never`.

## Inferred or generated types

Use one source per space. With the schemas in code, infer: the types change in the same commit as the schema. That includes files
`schema pull` wrote: they are ordinary `defineSchema` files, and a later pull refreshes them and their types.
`npx @localess/cli type generate` writes types from the space instead; use it when the project keeps no `schemas/` folder.

# Defining schemas, enums and fields

A Localess space has three kinds of schema:

- **`root`**: a document type, such as a page or a blog post. Documents are created from these.
- **`node`**: a block used inside another schema's `schema`/`schemas` field, such as a hero or a button.
- **`enum`**: a set of options for `option`/`options` fields.

## A complete example

One file per schema, plus an `index.ts` that collects them. This is the layout `localess schema pull` writes, so a pulled space and a
hand-written one look the same.

```ts
// schemas/button-type.ts
import { defineEnum } from '@localess/schema';

export const ButtonType = defineEnum({
  id: 'ButtonType',
  displayName: 'Button Type',
  values: [
    { name: 'Primary', value: 'primary' },
    { name: 'Secondary', value: 'secondary' },
  ],
});
```

```ts
// schemas/button.ts
import { defineField, defineSchema } from '@localess/schema';
import { ButtonType } from './button-type';

export const Button = defineSchema({
  id: 'Button',
  type: 'node',
  displayName: 'Button',
  previewField: 'label',
  fields: [
    defineField({ name: 'label', kind: 'text', displayName: 'Label', required: true, translatable: true, maxLength: 50 }),
    defineField({ name: 'type', kind: 'option', displayName: 'Type', source: ButtonType }),
    defineField({ name: 'icon', kind: 'asset', displayName: 'Icon', fileType: 'image' }),
  ],
});
```

```ts
// schemas/page.ts
import { defineField, defineSchema } from '@localess/schema';
import { Button } from './button';

export const Page = defineSchema({
  id: 'Page',
  type: 'root',
  displayName: 'Page',
  fields: [
    defineField({ name: 'title', kind: 'text', displayName: 'Title', required: true, translatable: true }),
    defineField({ name: 'body', kind: 'richtext', displayName: 'Body', translatable: true }),
    defineField({ name: 'buttons', kind: 'schemas', displayName: 'Buttons', schemas: [Button] }),
  ],
});
```

```ts
// schemas/index.ts: the entry file the CLI reads
import { defineConfig } from '@localess/schema';
import { Button } from './button';
import { ButtonType } from './button-type';
import { Page } from './page';

export const config = defineConfig({ schemas: [Button, ButtonType, Page] });
```

With TypeScript's `moduleResolution: "nodenext"`, or to run the files with plain Node.js, import them by file name, `from './button.ts'`,
and turn on TypeScript's `allowImportingTsExtensions` (in an Angular app, or one `tsc` compiles, `rewriteRelativeImportExtensions`).
`localess schema pull --ts-extensions` writes them that way.

The CLI loads the entry file and uses the first export shaped like a config (the default export is tried first). Check it with
`npx @localess/cli schema validate ./schemas/index.ts`, compare it with the space with `schema diff`, and send it with `schema push`.

## `defineSchema(definition)`

Defines a `root` or `node` schema.

| Property                              | Required | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                                  | Yes      | A letter first, then letters, digits, `-`, `_` or `.`, a letter or digit last, 2-50 characters: `HeroBanner`. Its type name, the one `type generate` and `schema pull` give it, is its PascalCase: `-`, `_` and `.` separate words, and every word starts upper case and keeps the rest as written (`hero-banner` and `heroBanner` take `HeroBanner`, `html-block` takes `HtmlBlock`, `HTMLBlock` stays `HTMLBlock`, `grid-3x3` takes `Grid3x3`). No two schemas take one type name, and none starts with `Localess` ([validation.md](validation.md)). It becomes `data._schema` in content as written |
| `type`                                | Yes      | `'root'` or `'node'`. Fixed once pushed: Localess refuses a type change. To make a block a page as well, keep the `node` and add a `root` with a `schema` field listing it                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `displayName`                         | No       | Shown in the Localess app, at most 50 characters, no spaces around                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `description`                         | No       | At most 250 characters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `labels`                              | No       | Tags to filter the Schemas page by. A schema with several shows under each, since the filter matches any picked label. Editors adding content don't see them. 2-50 characters each, no spaces, none twice                                                                                                                                                                                                                                                                                                                                                                                              |
| `previewField`                        | No       | The field shown as a block's title in the editor. Shown only for a `node`, under the block's name in a `schema`/`schemas` field; a `root` is never a block, so on one it has no effect yet (you can still set it). Must name one of this schema's own fields; a typo is a compile error. Only `text`, `textarea`, `number`, `color`, `date`, `datetime`, `boolean`, `option`, `options` fields can be one: `validate()` checks it (`schema/preview-field-kind`), the compiler does not                                                                                                                 |
| `deprecated`, `deprecatedDescription` | No       | On its way out, and what to use instead ([below](#deprecating))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `fields`                              | No       | The fields, in editor order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

It returns the definition with `source` and `schemas` references turned into ids, which is what Localess stores, and throws on a duplicate
field name.

## `defineEnum(definition)`

Defines an `enum`: `id`, and optionally `displayName`, `description`, `labels`, `deprecated` with `deprecatedDescription`
([below](#deprecating)), and `values`, a list of `{ name, value }`, each of which can be `deprecated` too. `name` is the label editors see
(1-50 characters, no spaces around); `value` is what content stores: 1-50 characters, a letter first, then letters, digits, `-` or `_`,
ending in a letter or digit (a single letter, such as `s`, is one). No two values share a `value`, and no two should share a `name`, or
editors could not tell them apart. Localess applies the same rules.

## `defineField(field)`

Defines one field. Every field has `name` and `kind`, and optionally `displayName` (at most 50 characters, 30 before Localess 5.4.0, no
spaces around), `description`, `required`, `deprecated` with `deprecatedDescription` ([below](#deprecating)) and, on most kinds,
`translatable`. The other properties depend on the kind: [field-kinds.md](field-kinds.md).

A field name starts with a lowercase letter, then letters, digits or `_`, ending in a letter or digit, 2-50 characters (at most 30 before
Localess 5.4.0) (`heroImage`), and does not contain `_i18n_`.

`defineField` returns its argument unchanged; a bare object literal in `fields` gets the same checks. A property the field's kind does not
have, `translatable` on the four kinds that refuse it, and a missing required property (such as `source` on `option`) are compile errors
either way:

```ts
defineSchema({ id: 'Price', type: 'node', fields: [{ name: 'amount', kind: 'number', maxLength: 5 }] });
// compile error on maxLength: Type 'number' is not assignable to type 'never'

defineField({ name: 'amount', kind: 'number', maxLength: 5 });
// compile error: maxLength is not a number property

defineField({ name: 'amount', kind: 'number', minValue: 0 }); // OK
```

The CLI loads schema files without checking types, so type-check them too (`tsc --noEmit`, with the schema files in the `include` of
`tsconfig.json`). `validate()`, which a push runs first, reports them too.

### Using a field in several schemas

Keep the field in a constant, or several in an array with `as const`, without which the inferred types are wrong, and put them in each
schema:

```ts
// schemas/shared-fields.ts
import { defineField } from '@localess/schema';

export const slugLine = defineField({ name: 'slugLine', kind: 'text', displayName: 'Slug line' });
export const seoFields = [
  defineField({ name: 'seoTitle', kind: 'text', displayName: 'SEO title', maxLength: 60 }),
  defineField({ name: 'seoImage', kind: 'asset', displayName: 'SEO image', fileType: 'image' }),
] as const;
```

```ts
defineSchema({ id: 'Article', type: 'root', previewField: 'slugLine', fields: [slugLine, ...seoFields] });
```

The inferred types have them like any other field. Localess keeps a copy per schema, so a change to the constant changes every schema that
uses it at the next push.

## `defineConfig({ schemas })`

Collects every schema of the space into one config: the unit the CLI reads and the one inference resolves references against. Every schema a
field references must be in it. It returns the config unchanged and throws on a duplicate schema id. The order of `schemas` does not matter:
a schema may reference one listed after it, and Localess lists schemas by id. Only `validate()` uses it, to report a type-name clash on the
later of the two ids.

Field names are case-sensitive. Schema ids are too, but two ids that take one type name (`Button` and `button`, `hero-banner` and
`HeroBanner`) are refused, by `validate()` (`schema/type-name-clash`) and by Localess: types and components could not tell them apart. So
are two that differ only in case (`HeroCard` and `Herocard`), whose files macOS and Windows take for one.

## By-value references

`option`/`options` fields take an enum in `source`; `schema`/`schemas` fields take a list of `node` schemas in `schemas`. Pass the
definitions themselves (`source: ButtonType`, `schemas: [Button]`) rather than their ids. Both work at runtime, since `defineSchema` turns
them into ids, and both infer through the config (`'primary' | 'secondary'` for an `option`). A definition also makes a typo or a renamed
schema a compile error, where an id that matches no schema silently infers `string` (and `validate()` reports it).

A schema that lists itself (a `MenuItem` with `children` of `MenuItem`s), or schemas that list each other, use the id string for that
reference: `schemas: ['MenuItem']`. By value, the module would read a definition before it exists, and loading fails
(`Cannot access 'MenuItem' before initialization`). Inference still resolves the id, recursively.

A `schema`/`schemas` field must list at least one schema, and only `node` schemas: the editor offers exactly the schemas listed.

## Changing a schema that has content

`schema push` sends each schema whole, and deletes a schema only when asked to and nothing uses it. A field removed in code leaves the
schema; a renamed field is a new, empty field, because Localess cannot tell a rename from a removal plus an addition, and no content is
migrated. `node_modules/@localess/cli/docs/schemas.md` gives the steps for renaming a field without losing what editors wrote, and what a
removed field leaves in content.

### Deprecating

What documents still use can't be removed yet. Mark it (Localess 5.4.0 and later): a field, a `root` or `node` schema, an enum, or one of an
enum's values. It works as before where it is used, is not offered for new use, and Localess counts what is left.

```ts
defineField({ name: 'teaser', kind: 'text', deprecated: true, deprecatedDescription: 'Use Lead' });

defineSchema({ id: 'Banner', type: 'node', deprecated: true, deprecatedDescription: 'Use Hero' });

defineEnum({
  id: 'Colors',
  values: [
    { name: 'Red', value: 'red', deprecated: true, deprecatedDescription: 'Use Crimson' },
    { name: 'Crimson', value: 'crimson' },
  ],
});
```

| `deprecated`    | In the editor                                                                           | Localess counts                                              |
| --------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| A field         | Shows the message, takes no new blocks, may be emptied, and is hidden where it is empty | the documents that hold something in it                      |
| A `root` schema | Its documents can be edited, moved and published; none can be created or cloned         | its documents                                                |
| A `node` schema | Its blocks can be edited, moved and deleted; none can be added or cloned                | the documents with such a block, and the fields that list it |
| An enum value   | Stays where it is chosen, with the message; other documents don't list it               | the documents that have it                                   |
| An enum         | Its fields work as before; the schema editor doesn't offer it to other fields           | the fields that use it                                       |

- The website is served as before.
- Editors read `deprecatedDescription` (at most 250 characters); on an enum, whoever edits schemas does.
- **A deprecated field can't be `required`**: nobody has to fill what is on its way out. Remove `required` as you deprecate it. Both
  together are a type error (`DeprecatedFieldCannotBeRequired`), an error of `validate()`, and refused by Localess.
- A field that is `required` and allows only deprecated schemas or values keeps it. It does not apply until something else can fill the
  field.
- The inferred types keep all of it, since content still has it. A deprecated field is optional, and so is one that only deprecated schemas
  or values could fill.
- The schema's page in the app and `localess schema diff` say what is left. Once nothing uses it, remove it from the code and push. A schema
  goes with `schema push --delete-schemas-not-in-code`, or in the app. One in use can't be deleted.
- `deprecated: false` is the same as leaving it out, as is `false` for `required` and `translatable`: none is sent. Nor is an empty text, or
  `fileType: 'any'`. The Localess editor stores the same, so `schema diff` shows only what somebody changed.
- `deprecatedDescription` needs `deprecated: true` beside it: without it, it is a type error, a warning of `validate()`, and not sent. With
  a condition on a field, write both together: `...(isOld && { deprecated: true as const, deprecatedDescription: 'Use Lead' })`. On a schema
  or an enum the inferred type would take it as always deprecated: write `deprecated: isOld` there.

### Other changes

Localess doesn't refuse the other changes, and existing documents keep what they hold. Where one takes content off the website,
`schema push` names it first and asks (`node_modules/@localess/cli/docs/schemas.md`):

| Change                                                      | Existing documents                                                                                                                                                                                                                                                                                                               | Do                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a value to an enum                                      | Unchanged                                                                                                                                                                                                                                                                                                                        | Nothing; editors can pick it                                                                                                                                                                                                                                                                                                                                                                                        |
| Remove or change an enum value that content uses            | Keep the old value: the editor flags it, and it stays until an editor removes it, so adding the value back brings it back. The API stops serving it once the document is saved or published again: an `option` then has no value (a translation falls back to the default locale's) and an `options` list keeps its other values | Change those documents to a value the enum keeps first ([find them](#finding-the-documents-to-fix)). Until then, handle the old value where you render it: `InferEnum` no longer includes it                                                                                                                                                                                                                        |
| Make a field `required: true`                               | Unchanged; a document without a value must get one when it is next saved or published                                                                                                                                                                                                                                            | The inferred type no longer allows a missing value, but existing documents can lack one: keep a guard where you render it until they are filled, and fill them before editors next touch them ([find them](#finding-the-documents-to-fix))                                                                                                                                                                          |
| Change a field's `kind` (e.g. `textarea` → `richtext`)      | Keep the old value in the old shape, which neither the editor nor the app reads as the new kind                                                                                                                                                                                                                                  | Treat it as a rename: keep the old field with `deprecated: true`, add a new field of the new kind, copy the values over, then remove the old one                                                                                                                                                                                                                                                                    |
| Remove a `node` from a `schema`/`schemas` field's `schemas` | Keep its blocks: the editor flags them, and they stay until an editor removes them, so listing the `node` again brings them back. The API stops serving them once the document is saved or published again. Once the `node` is deleted, its blocks open read-only, to copy from                                                  | Move what editors wrote into blocks the field keeps first ([find them](#finding-the-documents-to-fix)). Render a block your types don't list safely until then: the registry's fallback, or a `switch` default that returns `null` ([inference.md](inference.md#rendering-a-fields-blocks-registry-or-switch)). Only then delete the `node`; Localess refuses while a field lists it or a document has such a block |

### Finding the documents to fix

Localess has no search by field value, and a link does not say which schema its document uses, so read every document. This script prints
the full slug of each draft that still holds a removed value; for a newly required field, test `block.venue == null` instead. It reads
drafts, so it needs a Preview token (`LOCALESS_API_TOKEN`, never `LOCALESS_TOKEN`, which `@localess/cli` reads as its Management token),
makes one request per document, and reads the default locale: pass `locale` to `getContentById` to check a translatable field in another.

```ts
// find-content.mts: node --env-file=.env find-content.mts
import { localessClient } from '@localess/client';

const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
});
const blocks = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.flatMap(blocks)
    : value && typeof value === 'object'
      ? [value as Record<string, unknown>, ...Object.values(value).flatMap(blocks)]
      : [];

const links = await client.getLinks({ kind: 'document', version: 'draft' });
for (const { id, fullSlug } of Object.values(links)) {
  const { data } = await client.getContentById(id, { version: 'draft' });
  if (blocks(data).some(block => block._schema === 'Event' && block.status === 'cancelled')) console.log(fullSlug);
}
```

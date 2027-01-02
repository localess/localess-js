<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/schema

Define your [Localess](https://localess.app) content schemas **in TypeScript**, keep them in version control, and get the content types of
every schema inferred for free.

Instead of clicking a content model together in the Localess app and then hand-writing matching interfaces that drift, you write the schema
once. `@localess/cli` pushes it to your space, and `InferContent` derives the exact shape `getContentBySlug()` will return — including
nested blocks and enum unions.

**Zero external dependencies** — `@localess/model` is the only entry in `dependencies`. See
[ADR 008](https://github.com/localess/localess-js/blob/main/docs/decisions/008-schema-package.md).

## Requirements

- Node.js >= 24.0.0 (24.15.0 for `@localess/cli`)
- Localess 5.4.0 or later, to pull, diff or push the definitions with `@localess/cli`

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install --save-dev @localess/schema @localess/cli

# yarn
yarn add -D @localess/schema @localess/cli

# pnpm
pnpm add -D @localess/schema @localess/cli
```

A dev dependency is enough when the app imports the schemas with `import type` only, as for [inferred types](./docs/inference.md). Install
it as a dependency if app code calls `validate()` or another function at runtime.

---

## Defining a schema

Straight from the [schema playground](https://github.com/localess/localess-js/tree/main/playgrounds/schema). An enum, a reusable block, and
a root document that nests it:

```ts
// schemas/button-type.ts
import { defineEnum } from '@localess/schema';

export const ButtonType = defineEnum({
  id: 'ButtonType',
  displayName: 'Button Type',
  description: 'It will define the visual part of a button.',
  labels: ['button'],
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
  description: 'A button',
  previewField: 'label',
  fields: [
    defineField({
      name: 'label',
      kind: 'text',
      displayName: 'Label',
      required: true,
      translatable: true,
      minLength: 3,
      maxLength: 30,
    }),
    defineField({ name: 'type', kind: 'option', displayName: 'Type', required: true, source: ButtonType }),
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
    defineField({ name: 'title', kind: 'text', displayName: 'Title', translatable: true }),
    defineField({ name: 'description', kind: 'textarea', displayName: 'Description', translatable: true }),
    defineField({ name: 'buttons', kind: 'schemas', displayName: 'Buttons', schemas: [Button] }),
    defineField({ name: 'content', kind: 'richtext', displayName: 'Content', translatable: true }),
  ],
});
```

Collect them into a config — this is the file the CLI reads:

```ts
// schemas/index.ts
import { defineConfig } from '@localess/schema';
import { Button } from './button';
import { ButtonType } from './button-type';
import { Page } from './page';

export const config = defineConfig({ schemas: [Button, ButtonType, Page] });
```

`type: 'root'` marks a schema that can be a document of its own; `type: 'node'` is a block only usable inside another schema.

---

## Inferring content types

This is the payoff — no hand-written interfaces:

```ts
import type { InferContent, InferContentData } from '@localess/schema';
import type { config } from './schemas';
import type { Page } from './schemas/page';

/** Unions the content type of every root schema — type a page-fetching function with this. */
export type ContentData = InferContentData<typeof config>;

/** Resolves a single schema, `schemas`/`schema` references included. */
export type PageContent = InferContent<typeof Page, typeof config>;
```

`PageContent` now has `title?: string`, `buttons?: ButtonContent[]`, and `type: 'primary' | 'secondary'` on each button — the enum narrowed
to a literal union, resolved through the nesting. Change `minLength` in the schema and nothing breaks; rename a field and every call site
fails to compile.

Use it with the client:

```ts
const content = await client.getContentBySlug<PageContent>('home', { locale: 'en' });
content.data?.buttons?.[0]?.type; // 'primary' | 'secondary' | undefined
```

`InferEnum<typeof ButtonType>` gives you the value union on its own.

---

## Validating before you push

`validate(config)` checks ids, field constraints and cross-schema references locally — no network:

```ts
import { validate } from '@localess/schema';
import { config } from './schemas';

const result = validate(config);
// → { ok: true, issues: [] }

if (!result.ok) {
  for (const issue of result.issues) {
    console.error(`${issue.severity} ${issue.code} at ${issue.path}: ${issue.message}`);
  }
}
```

Each issue carries `severity` (`'error' | 'warning'`), a stable `code` such as `schema/invalid-id`, the `path` to the offending schema or
field, and a human-readable `message`.

`toSchemaExport(config)` produces the wire format the API accepts, if you'd rather push it yourself than use the CLI.

---

## The CLI workflow

[`@localess/cli`](../cli) drives the round trip. From the playground's `package.json`:

```jsonc
{
  "scripts": {
    "schema:validate": "localess schema validate ./src/schemas/index.ts",
    "schema:diff": "localess schema diff ./src/schemas/index.ts",
    "schema:push": "localess schema push ./src/schemas/index.ts",
    "schema:pull": "localess schema pull --path ./src/schemas/pulled",
  },
}
```

`diff` shows what a push would change before it changes it. `pull` goes the other way, generating these definitions from a space you already
modelled in the UI — useful for adopting schemas-as-code on an existing project.

---

## Field kinds

`text`, `textarea`, `markdown`, `richtext`, `number`, `color`, `date`, `datetime`, `boolean`, `option`, `options`, `link`, `reference`,
`references`, `asset`, `assets`, `schema`, `schemas`.

Each kind accepts its own options — `minLength`/`maxLength` on text, `minValues`/`maxValues` on lists, `minDate`/`maxDate` on dates,
`source` on `option`, `schemas` on `schema`/`schemas`, `fileType` on assets — and `defineField` is typed per kind, so an option that doesn't
belong is a compile error rather than a runtime surprise.

Mark a field, a schema, an enum or one of its values `deprecated: true` while its content is moved: it keeps working where it is used, and
editors are not offered it for new use ([Deprecating](./docs/defining.md#deprecating)).

---

## Related

- [`@localess/cli`](../cli) — push, pull, diff, validate, and type generation
- [`@localess/model`](../model) — the wire types this package emits
- [CONTRIBUTING.md](./CONTRIBUTING.md) — adding a field kind

## Documentation

| File                                        | Covers                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [defining.md](./docs/defining.md)           | `defineSchema`, `defineEnum`, `defineField`, `defineConfig`, ids and names, by-value references |
| [field-kinds.md](./docs/field-kinds.md)     | Every field kind, its options and the type it infers                                            |
| [inference.md](./docs/inference.md)         | `InferContent`, `InferContentData`, `InferEnum`, and using them with a framework package        |
| [validation.md](./docs/validation.md)       | Every `validate()` rule and issue code; `toSchemaExport`                                        |
| [api-reference.md](./docs/api-reference.md) | Every export                                                                                    |

Guide on the Localess website: [Schema as Code](https://localess.app/docs/frameworks/schema-as-code).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/schema/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)

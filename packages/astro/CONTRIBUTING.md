# Contributing to @localess/astro

Astro integration layer. Depends on `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview` (plus
`morphdom`). Components never fetch data — they accept server-fetched data as props, same rule as `@localess/react`.

## Package boundaries

`@localess/client` is an implementation detail of this package. Consumer-facing code (playgrounds, docs, examples, and the code this package
_generates_ into the consumer's build — `virtual:localess-init`, `virtual:import-localess-components`, the injected `page` scripts) must
only ever import from `@localess/astro` — never `@localess/client` directly. If a consumer needs something from `@localess/client` that
isn't re-exported yet, add it to `src/index.ts`'s re-exports rather than telling consumers to import `@localess/client` themselves.

**The client-import boundary.** This package follows `CLAUDE.md` rule 7. Exactly three locations import `@localess/client` directly, and
`src/import-boundary.test.ts` fails the build if a fourth appears:

- `src/index.ts` — the public re-exports (`localessClient` and `LocalessApiError` from `@localess/client`; `loadLocalessSync`,
  `applyLiveEdit`, `localessEditable`, `localessEditableField`, `isBrowser`, `isIframe`, and the sync event types from
  `@localess/live-preview`). This is the sanctioned pass-through to consumers, and it is **load-bearing**: the generated
  `virtual:localess-init` module imports `localessClient` from `@localess/astro`, so this re-export must not be "cleaned up". There is a
  test asserting the generated code never references `@localess/client`.
- `src/models/**` — the models module. `src/models/index.ts` re-exports what the package needs from the client (the `LocalessClient` and
  `LocalessClientOptions` types) and `EventToApp` and `LiveEdit` from `@localess/live-preview`; `src/models/client.ts` builds
  `LocalessOptions` on top of `LocalessClientOptions`. **Model types come from `@localess/model`**, imported by whichever file needs them,
  never via the client's re-export — the guard test checks this separately; `src/index.ts` re-exports them all with
  `export type * from '@localess/model'`.
- `src/utils/index.ts` — the utils module, for the client functions this package's own files need: `logLocalessConfig`.

Everything else reaches the client through `'../models/index.js'` (types) or `'../utils/index.js'` (functions). Relative imports in
TypeScript source carry a `.js` extension: the package is ESM-only (ADR 015), and its declarations must resolve under
`moduleResolution: nodenext`. Note the package uses two of rule 7's three roles: there is no client file, because there is no
`localessClient(...)` call in TypeScript source — the client is constructed inside the generated `virtual:localess-init` module. The
`.astro` components import `localessEditable` from `'../'` and types from `'../models'`.

For `@localess/richtext` (ADR 007), exactly two files import it: **`src/richtext.ts`** (`buildRichTextTree`, `renderRichTextToHtml` with its
`renderLocalessRichTextToHtml` alias, the escape helpers, and the types of the `components` prop, which it builds) and
**`src/models/index.ts`** (richtext _types_ only). `src/index.ts` re-exports what is public of `src/richtext.ts`; `buildRichTextTree` is
not.

`LocalessRichText.astro` resolves the content with `buildRichTextTree`, and `RichTextNodes.astro`, which is internal and has no `exports`
subpath, renders the result by calling itself. Two things to keep:

- **No whitespace between the tags in `RichTextNodes.astro`.** An app compiles these files with its own `compressHTML`, and with `false`
  every line break in the template lands in the text. `vitest.config.mts` sets `false`, so the fixture tests fail on one.
- **`src/richtext.ts` is an entry in `vite.config.mts`**, as is `src/lib/missing-component.ts`: `.astro` files are copied, not bundled, so
  the build does not see what they import and would drop `buildRichTextTree` from `dist/richtext.js`.

**No Node.js import in `src/`.** `@localess/astro` loads in the browser too, for the sync script, so Vite reads the integration's files for
the browser build and warns about each `node:` import in every site's build log. `src/lib/print-config.ts`, which prints the configuration
in the terminal, calls `process.getBuiltinModule()` instead. A test checks it.

## Adding a New Component

**1. Create `src/components/<Name>.astro`:**

```astro
---
import { localessEditable } from '../';
import type { LocalessSchemaProps } from '../models';

export type Props = LocalessSchemaProps; // or LocalessSchemaProps<YourContentType>

const { data, links, references, assets, locale, ...restProps } = Astro.props;
---

<div {...localessEditable(data)} {...restProps}>
  {/* render data fields here */}
</div>
```

Rules:

- Always spread `{...localessEditable(data)}` on the root element — it adds `data-ll-id` and `data-ll-schema` for Visual Editor targeting
  (harmless no-op when sync is disabled).
- Always spread `{...restProps}` on the root element so `class`, etc. pass through.
- Accept `links`, `references`, `assets` and `locale` as optional props and forward them to any nested `LocalessComponent` instances.
- Never call `getLocalessClient()` or fetch data inside a component.
- Type props with `LocalessSchemaProps<T>` from `../models` (same generic shape `@localess/react` uses), passing a real content type as `T`
  — never `unknown` or an ad hoc inline shape. Reserve `LocalessComponentProps` for the built-in `LocalessComponent` renderer itself. A
  component's props are the contract for what data it expects; typing them loosely just pushes the "what shape is this?" question onto every
  caller. Components that aren't schema components (e.g. `LocalessDocument`, `LocalessRichText`) declare their own `Props` interface using
  model types (`Content`, `LocalessRichTextInput`).
- Import from `'../'` (functions) and `'../models'` / `'../richtext'` (types, rich text) — never from `@localess/client` or
  `@localess/richtext` inside a `.astro` file.

**2. Import path:** any new `.astro` component that's part of this package's _public_ API needs its own subpath export in `package.json`
(`"./<Name>.astro": "./dist/components/<Name>.astro"`). The `vite-plugin-static-copy` target in `vite.config.mts` already copies
`src/components/*.astro` to `dist/components/`, so no build change is needed for a component — `.astro` files cannot be re-exported through
`index.ts`. `.astro` files export their component as the **default** export, so consumers import with
`import <Name> from '@localess/astro/<Name>.astro'`, not a named import.

**3. Test with `astro/container`, unless your component imports a `virtual:*` module:**

`AstroContainer.renderToString` requires a real `AstroComponentFactory` — Astro's renderer checks
`Component.isAstroComponentFactory === true`, which only the `.astro` compiler sets. A hand-rolled mock object throws `NoMatchingRenderer`.
Render the package's own `.astro` files directly (as `LocalessRichText.test.ts` does); if a test needs a throwaway component, add a real
`.astro` file in `src/__fixtures__/` rather than a mock (as `LocalessComponent.test.ts` does). `vitest.config.mts` uses `getViteConfig` from
`astro/config` so `.astro` imports compile in tests. A component that imports the integration's virtual modules (`virtual:localess-options`,
`virtual:import-localess-components`) is rendered with `vi.mock` factories for them, as `LocalessComponent.test.ts` does.

```typescript
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import MyComponent from './MyComponent.astro';

it('renders expected output', async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(MyComponent, { props: { data: { _id: '1', _schema: 'x' } } });
  expect(html).toContain('data-ll-id="1"');
});
```

**Exception:** `LocalessComponent.astro` imports `virtual:import-localess-components` / `virtual:localess-options` (and
`LocalessDocument.astro` imports `LocalessComponent.astro`), which only resolve inside a real Astro build with the `localess()`
integration's Vite plugins registered — `AstroContainer.create()` has no supported way to inject custom plugins (confirmed against
`astro/dist/container/index.d.ts`'s `AstroContainerOptions`: only `renderers`, `astroConfig`, `resolve`, `manifest`). There are no unit
tests for these two components; verify changes to them manually against `playgrounds/astro-ssr` or `playgrounds/astro-ssg` instead. This
matches `@storyblok/astro`'s own `StoryblokComponent.astro`, which has the same gap for the same reason.

**4. Update the agent docs** (`AGENTS.md`, `docs/*.md`) if the change affects the public API (per the repo's `CLAUDE.md` rule 6; see "Agent
docs" below).

## Adding an Integration Option

1. Add the field (with JSDoc and `@default`) to `LocalessOptions` in `src/models/client.ts`.
2. Resolve its default in `localessIntegration()` (`src/lib/localess-integration.ts`) and thread it to the relevant Vite plugin or injected
   script.
3. **Never** pass `token` (or the whole `resolvedOptions`) into `vitePluginLocalessOptions` — `virtual:localess-options` is read by `.astro`
   frontmatter and the live-preview middleware. Only `clientOptions` may carry the token, and only into `vitePluginLocalessInit`, whose
   module is injected exclusively via the `page-ssr` stage (ADR 001; this package's token is secret-only, not yet reworked for public
   tokens). Anything that must reach the browser (currently `origin`, `spaceId`) goes through the injected `page` script as a JSON literal.
4. Document it in the options table of `docs/setup.md`, and in the doc of its topic.

## Adding a New Entrypoint (middleware / toolbar style)

Files Astro references by `entrypoint` string — `src/live-preview/middleware.ts` (`@localess/astro/middleware`) and
`src/dev-toolbar/toolbar-app.ts` (`@localess/astro/toolbarApp`) — aren't reachable through `index.ts`. A new one needs its own
`build.lib.entry` in `vite.config.mts` **and** a matching `exports` subpath in `package.json` (`types`/`default`; the package is ESM-only).
Anything that imports `virtual:localess-options` outside a `.astro` file (as `middleware.ts` does) must also be listed in
`rolldownOptions.external` and carry a `@ts-expect-error` on the import, since the virtual module only resolves in the consumer's build.

## Agent docs

The user-facing reference ships in the package: `AGENTS.md` (rules and a doc index) and `docs/*.md` (one file per topic), both in
`package.json` `files` (ADR 014). The part of `AGENTS.md` from its first `## ` heading stays under 4096 bytes: `localess agents-md` copies
it into users' projects. A new doc file goes in the `AGENTS.md` index and the README's documentation table. After `npm run build:astro`,
check with:

```bash
node scripts/verify-agent-docs.mjs astro   # from the monorepo root
```

It fails on a broken link or anchor, a doc missing from the index, the byte budget, an export the docs never mention, or a subpath of
`exports` (each `.astro` component, `middleware`, `toolbarApp`) the docs never name.

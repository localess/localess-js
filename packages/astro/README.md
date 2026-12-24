<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/astro

The Astro integration for [Localess](https://localess.app): one entry in `integrations`, and your `.astro` components become the renderers
for your content schemas — with Visual Editor live preview on top.

## Requirements

- Node.js >= 24.0.0
- Astro ^6.0.0 || ^7.0.0 (peer dependency)

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# npm
npm install @localess/astro

# yarn
yarn add @localess/astro

# pnpm
pnpm add @localess/astro
```

---

## Setup

Two calls: `localess()` sets up rendering, and takes no token. `localessClient()` fetches, on the server. Both need the space:

```ts
// src/lib/space.ts
export const space = { origin: 'https://cms.example.com', spaceId: 'YOUR_SPACE_ID' };
```

```js
// astro.config.mjs
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';
import { space } from './src/lib/space.ts';

export default defineConfig({
  env: {
    schema: { LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }) },
  },
  integrations: [
    localess({
      ...space,
      componentsDir: 'src/components/localess',
    }),
  ],
});
```

```ts
// src/lib/localess.ts
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';
import { space } from './space.ts';

export const client = localessClient({ ...space, token: LOCALESS_API_TOKEN });
```

That is a static site, Astro's default. To render pages on request, add `output: 'server'` and an adapter (`npx astro add node`):
[astro.md](./docs/astro.md#ssr-pages-rendered-on-a-server). For the deployment your editors open:
[visual-editor.md](./docs/visual-editor.md#a-preview-deployment).

Every `.astro` file under `componentsDir` is registered for the schema its file name gives (`hero-section.astro` serves `HeroSection`) — no
manual registry to keep in sync. `components` registers individual components by path, and always wins over a file of the same name.

> **Security:** read the token from `astro:env/server`, as above. Astro then refuses to build browser code that imports the client, and the
> token is not in the build either: a server reads it from its environment — see [setup.md](./docs/setup.md#tokens).

| Option              | Default | Purpose                                                                                                                                         |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `componentsDir`     | none    | Folder of schema components; unset, no folder is read                                                                                           |
| `fallbackComponent` | none    | Path of the component a block with an unregistered schema renders; `false` renders nothing; without it, an inline message and a console warning |
| `enableSync`        | `false` | Visual Editor sync: click-to-select, reload after save/publish                                                                                  |
| `livePreview`       | `false` | Visual Editor: each edit shown as it is typed, via `getLivePayload` (needs `output: 'server'`)                                                  |

Every option is in [setup.md](./docs/setup.md#localess).

---

## Fetching and rendering a page

```astro
---
// src/pages/[...path]/index.astro
import { LocalessApiError } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import Layout from '../../layouts/Layout.astro';
import { client } from '../../lib/localess.ts';

let document;
try {
  document = await client.getContentBySlug('home', { locale: 'en', resolveLink: true });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) {
    Astro.response.status = 404;
    return Astro.rewrite('/404');
  }
  throw error;
}
---

<Layout>
  <LocalessDocument document={document} />
</Layout>
```

`LocalessApiError.status` is how you tell a missing slug from a real failure.

Note that components are imported from their own paths (`@localess/astro/LocalessDocument.astro`), while functions and types come from the
package root.

---

## A schema component

Each component receives its block as `data`, plus the resolved `links`, `references` and `assets` maps and the `locale` the content was
fetched in:

```astro
---
// src/components/localess/Page.astro
import { localessEditable, localessEditableField } from '@localess/astro';
import type { LocalessSchemaProps } from '@localess/astro';
import LocalessComponent from '@localess/astro/LocalessComponent.astro';
import LocalessRichText from '@localess/astro/LocalessRichText.astro';
import type { Page } from '../../../.localess/localess';

export type Props = LocalessSchemaProps<Page>;

const { data, links, references, assets, locale } = Astro.props;
---

<main {...localessEditable(data)}>
  <h1 {...localessEditableField<Page>('title')}>{data.title}</h1>

  <div>
    {data.buttons?.map(button => (
      <LocalessComponent data={button} links={links} references={references} assets={assets} locale={locale} />
    ))}
  </div>

  {data.content && (
    <div {...localessEditableField<Page>('content')}>
      <LocalessRichText content={data.content} />
    </div>
  )}
</main>
```

Nested blocks go back through `<LocalessComponent>`, which looks each one up by its `_schema` — so `Page` never needs to know what a
`Button` is. Pass `links`, `references`, `assets` and `locale` down so they stay available at any depth.

`<LocalessRichText>` takes `attributes={{ link: { class: 'link' } }}` to add classes, and `components={{ link: RichLink }}` to replace an
element with your own Astro component: [content-helpers.md](./docs/content-helpers.md#rich-text).

---

## Live preview

With `livePreview: true`, `getLivePayload(Astro, documentId)` returns the unsaved edit of a document the editor has edited since the page
loaded, so pass the rendered document's `id` and apply the edit to the content you fetched:

```astro
---
import { applyLiveEdit, getLivePayload } from '@localess/astro';
import LocalessDocument from '@localess/astro/LocalessDocument.astro';
import { client } from '../lib/localess.ts';

let content = await client.getContentBySlug(slug, { locale, resolveLink: true });
const preview = await getLivePayload(Astro, content.id);
if (preview.data) content = applyLiveEdit(content, preview);
---

<LocalessDocument document={content} />
```

---

## Assets

```ts
import { resolveAsset, resolveAssetDownload, resolveAssetOriginal } from '@localess/astro';

resolveAsset(data.heroImage, { w: 800, f: 'webp' }); // a transformed rendition
resolveAssetOriginal(data.heroImage); // the uploaded bytes, inline
resolveAssetDownload(data.brochure); // the uploaded bytes, as an attachment
```

They need no client, and also work in the browser, such as in a hydrated component. `resolveAsset` always returns a rendition — a still
raster is re-encoded even with no parameters. `resolveAssetOriginal` is the only way to get the original file back.

---

## Documentation

| File                                            | Covers                                                                                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [astro.md](./docs/astro.md)                     | **Start here:** SSR and SSG, each with a complete example, and where the token is                                                        |
| [setup.md](./docs/setup.md)                     | `localess()`, `localessClient()` and their options, tokens, generated types                                                              |
| [fetching.md](./docs/fetching.md)               | Slugs, locales, translations, missing pages, drafts and caching                                                                          |
| [components.md](./docs/components.md)           | `LocalessDocument`, `LocalessComponent`, the component registry and which schema a file serves, writing a schema component, the fallback |
| [visual-editor.md](./docs/visual-editor.md)     | `livePreview` and `enableSync`, `getLivePayload`, a preview deployment, letting the editor frame your site                               |
| [content-helpers.md](./docs/content-helpers.md) | `findLink`, `findReference`, `findAsset`, asset URLs, rich text and its components                                                       |
| [api-reference.md](./docs/api-reference.md)     | Every export                                                                                                                             |

Guide on the Localess website: [Astro](https://localess.app/docs/frameworks/astro).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/astro/SKILL.md` line from your agent instructions.

## Related

- [`@localess/client`](../client) — the underlying SDK, which fetches the content
- [`@localess/richtext`](../richtext) — the rich text model and renderer
- [Astro playground](https://github.com/localess/localess-js/tree/main/playgrounds/astro-ssr) — the source of the examples above

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)

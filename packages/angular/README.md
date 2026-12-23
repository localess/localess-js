<br/>
<br/>
<img src="https://github.com/Lessify/localess/wiki/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/angular

The Angular integration for [Localess](https://localess.app): content fetching that hands server-fetched content to the browser, a component
registry that maps content schemas to your own components, rich text rendering, asset URLs for `NgOptimizedImage`, and Visual Editor live
sync.

One entry point for the browser and the server, for client-side rendered, server-rendered and prerendered apps, and for AnalogJS.

> **Security:** `app.config.ts` is bundled into the browser, so give `provideLocalessClient()` a **Public** (read-only) token there. In an
> SSR > app, `app.config.server.ts` never reaches the browser: a client there may hold a Preview token.

## Requirements

- Node.js >= 24.0.0
- Angular 22: `@angular/core`, `@angular/common`, `@angular/compiler`, `@angular/platform-browser` (peer dependencies)

## Installation

```bash
# npm
npm install @localess/angular

# yarn
yarn add @localess/angular

# pnpm
pnpm add @localess/angular
```

---

## Setup

Two providers in `app.config.ts`: `provideLocaless()` renders, with the components for your schemas, and takes no token;
`provideLocalessClient()` fetches, from the same space:

```ts
// app.config.ts
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideLocaless(
      {
        origin: 'https://my-localess.web.app',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: true, // only on the deployment editors use
      },
      withLocalessComponents({
        Page: PageComponent, // eager
        Hero: () => import('./hero.component').then(m => m.HeroComponent), // lazy
      })
    ),
    provideLocalessClient({ token: 'YOUR_PUBLIC_TOKEN' }), // bundled into the browser
  ],
};
```

The keys are your schema ids. In an SSR app, `app.config.server.ts` can have a `provideLocalessClient()` of its own, with the server's
token: it replaces the browser's during server rendering. When only the server fetches, it is the only one, and no token reaches the
browser. Every option: [setup.md](./docs/setup.md).

## Fetching content

`LocalessContentService` fetches in a route resolver. In an SSR app, what the server fetched reaches the browser through `TransferState`, so
hydration makes no second request:

```ts
const contentResolver: ResolveFn<Content<Page> | undefined> = async route => {
  const slug = route.url.map(segment => segment.path).join('/') || 'home';
  try {
    return await inject(LocalessContentService).contentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) return undefined;
    throw error;
  }
};
```

Links, translations, and the parameters: [fetching.md](./docs/fetching.md).

## Rendering content

`<ll-document>` renders a fetched page through your registered components, and applies live edits from the Visual Editor:

```ts
@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `@if (content(); as content) {
    <ll-document [document]="content" />
  }`,
})
export class SlugComponent {
  readonly content = input<Content<Page>>();
}
```

Each schema component extends `SchemaComponent<T>`, which declares the `data`, `links`, `references`, `assets` and `locale` inputs and marks
the host for the Visual Editor. Render nested blocks with `[llComponent]`:

```ts
@Component({
  selector: 'app-page',
  imports: [LocalessComponentDirective],
  template: `
    @for (item of data().body; track item._id) {
      <ng-container [llComponent]="item" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
    }
  `,
})
export class PageComponent extends SchemaComponent<Page> {}
```

More in [components.md](./docs/components.md).

## Links, assets and rich text

```html
<a [href]="findLink(data().link)">{{ data().label }}</a>
<img [ngSrc]="data().image | llAsset" width="800" height="600" alt="" />
<ll-rich-text [content]="data().body" />
```

`findLink`, `findReference` and `findAsset` read the maps a fetch with `resolveLink`, `resolveReference` and `resolveAsset` fills.
`provideLocaless()` sets Angular's image loader, so `NgOptimizedImage` resizes Localess assets. `<ll-rich-text>` (`LocalessRichText`) takes
`[attributes]` to add classes and `[components]` to replace an element with your own component. More, with the transform parameters:
[content-helpers.md](./docs/content-helpers.md).

## Visual Editor sync

With `enableSync: true`, inside the Visual Editor, `<ll-document>` re-renders on every keystroke for its own document. For your own
handling, `LocalessSyncService` has `onDocument`, `on` and `onChange`, and `localessSyncEvent()` gives the latest event as a signal. Drafts
and letting the editor frame your site: [visual-editor.md](./docs/visual-editor.md).

---

## Related

- [`@localess/client`](../client) — the underlying SDK, re-exported whole from this package
- [`@localess/richtext`](../richtext) — the rich text model and renderer
- Playgrounds: [Angular SSR](../../playgrounds/angular-ssr), [static Angular](../../playgrounds/angular-ssg),
  [AnalogJS](../../playgrounds/analog-ssr), [static AnalogJS](../../playgrounds/analog-ssg)

## Documentation

| File                                            | Covers                                                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [setup.md](./docs/setup.md)                     | Tokens, `provideLocaless()`, `provideLocalessClient()`, `withLocalessComponents()`, generated types |
| [fetching.md](./docs/fetching.md)               | `LocalessContentService`, `TransferState`, missing pages, translations, `LocalessClientService`     |
| [components.md](./docs/components.md)           | `<ll-document>`, `[llComponent]`, writing a `SchemaComponent`, editor attributes                    |
| [rendering-modes.md](./docs/rendering-modes.md) | SSR, prerendering a static site, AnalogJS                                                           |
| [visual-editor.md](./docs/visual-editor.md)     | Live editing, drafts, letting the editor frame your site, `LocalessSyncService`                     |
| [content-helpers.md](./docs/content-helpers.md) | Links, references, asset URLs and `NgOptimizedImage`, rich text and its components                  |
| [api-reference.md](./docs/api-reference.md)     | Every export                                                                                        |

Guides on the Localess website: [Angular](https://localess.app/docs/frameworks/angular),
[AnalogJS](https://localess.app/docs/frameworks/analog).

## AI coding agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (rules and an index) and [`docs/`](./docs) (one file
per topic). They describe the version you installed. Agents do not search `node_modules` on their own, so in your app's folder run:

```bash
npx @localess/cli agents-md
```

It copies the rules and the doc index of each installed `@localess/*` package into your project's `AGENTS.md`, and makes `CLAUDE.md` import
it for Claude Code. Run it again after upgrading, or check it in CI with `--check`. It replaces the `SKILL.md` of 4.x, which is no longer
shipped: remove an `@node_modules/@localess/angular/SKILL.md` line from your agent instructions.

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)

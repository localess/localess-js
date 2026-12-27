<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# @localess/angular

The Angular integration for [Localess](https://localess.app): content fetching that hands server-fetched content to the browser, a component
registry that maps content schemas to your own components, rich text rendering, asset URLs for `NgOptimizedImage`, and Visual Editor live
sync.

One entry point for the browser and the server, for client-side rendered, server-rendered and prerendered apps, and for AnalogJS.

> **Security:** with server rendering, on request or at build time, the token stays in `app.config.server.ts`, which never reaches the
> browser. Only a browser-only app has a token in `app.config.ts`, where every visitor can read it: use a **Public** (read-only) token
> there. A Preview token, which reads drafts, throws in the browser.

## Requirements

- Node.js >= 24.15.0, which Angular 22 needs
- Angular 22: `@angular/core`, `@angular/common`, `@angular/compiler`, `@angular/platform-browser`, `@angular/router` (peer dependencies)

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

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

Two providers. `provideLocaless()`, in `app.config.ts`, renders, with the components for your schemas, and takes no token:

```ts
// src/app/app.config.ts
import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { PageComponent } from './page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideClientHydration(),
    provideLocaless(
      {
        origin: 'https://cms.example.com',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: environment.preview, // only on the deployment editors use: docs/visual-editor.md
      },
      withLocalessComponents({
        Page: PageComponent, // eager
        Hero: () => import('./hero.component').then(m => m.HeroComponent), // lazy
      })
    ),
  ],
};
```

The keys are your schema ids. `provideLocalessClient()` fetches, from the same space, with the token. With server rendering it goes in
`app.config.server.ts`, so no token reaches the browser:

```ts
// src/app/app.config.server.ts
import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideLocalessClient } from '@localess/angular';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
```

A browser-only app calls it in `app.config.ts` instead, with a Public token. Complete examples: [angular-cli.md](./docs/angular-cli.md) and
[analog.md](./docs/analog.md). Every option: [setup.md](./docs/setup.md).

## Fetching content

`LocalessContentService` fetches in a route resolver. With server rendering, only the server fetches from Localess: the browser takes over
what it fetched, on the first page and after a click on a `routerLink`:

```ts
const contentResolver: ResolveFn<Content<Page> | undefined> = async route => {
  const contentService = inject(LocalessContentService);
  const response = inject(RESPONSE_INIT); // from @angular/core, before the first `await`; null in the browser
  const slug = route.url.map(segment => segment.path).join('/') || 'home';
  try {
    return await contentService.contentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
  } catch (error) {
    const missing = error instanceof LocalessApiError && error.status === 404;
    if (!missing && !response) throw error; // in the browser, and in a prerender
    if (response) response.status = missing ? 404 : 500;
    return undefined; // render your 404 or error page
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
@if (data().image?.uri) {
<img [ngSrc]="data().image | llAsset" width="800" height="600" alt="" />
}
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
- Playgrounds: [Angular SSR](https://github.com/localess/localess-js/tree/main/playgrounds/angular-ssr),
  [static Angular](https://github.com/localess/localess-js/tree/main/playgrounds/angular-ssg),
  [browser-only Angular](https://github.com/localess/localess-js/tree/main/playgrounds/angular-spa),
  [AnalogJS](https://github.com/localess/localess-js/tree/main/playgrounds/analog-ssr),
  [static AnalogJS](https://github.com/localess/localess-js/tree/main/playgrounds/analog-ssg),
  [browser-only AnalogJS](https://github.com/localess/localess-js/tree/main/playgrounds/analog-spa)

## Documentation

Start with your framework's file. Each describes the three kinds of app, SSR, SSG and SPA: where to fetch, which token, and a complete
example.

| File                                    | Covers                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| [angular-cli.md](./docs/angular-cli.md) | Angular CLI: server rendering, prerendering a static site, a browser-only app |
| [analog.md](./docs/analog.md)           | AnalogJS: server rendering, prerendering a static site, a browser-only app    |

Shared by both:

| File                                            | Covers                                                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [setup.md](./docs/setup.md)                     | Tokens, `provideLocaless()`, `provideLocalessClient()`, `withLocalessComponents()`, generated types |
| [fetching.md](./docs/fetching.md)               | `LocalessContentService`, from the server to the browser, missing pages, translations               |
| [components.md](./docs/components.md)           | `<ll-document>`, `[llComponent]`, writing a `SchemaComponent`, editor attributes                    |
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

# Rendering content: `LocalessComponent`, `LocalessDocument`, `useLocaless`, `useLocalessContent`

## Which one

|                  | `LocalessComponent`                  | `LocalessDocument`                      | `useLocalessContent`                                  | `useLocaless`                                                |
| ---------------- | ------------------------------------ | --------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------ |
| Fetches content  | No                                   | No                                      | Yes, in the browser                                   | Yes, in the browser                                          |
| Live editing     | No (marks elements for the editor)   | Yes                                     | Yes                                                   | Yes                                                          |
| Server Component | Yes                                  | `/rsc` version: yes. Default export: no | No                                                    | No                                                           |
| Use for          | Rendering one block and its children | A page whose content the server fetched | A client-rendered page, with its 404 and error states | Server-fetched content updated in the browser (`?? initial`) |

## `LocalessComponent`

Renders one content block with the component registered for its schema.

```tsx
import { LocalessComponent } from '@localess/react';

<LocalessComponent data={content.data} links={content.links} references={content.references} assets={content.assets} />;
```

1. It reads `data._schema` and looks up the registered component.
2. Found: it renders that component with `data`, `links`, `references`, `assets`, `locale`, any extra props you pass, and the `data-ll-id` /
   `data-ll-schema` attributes the Visual Editor uses.
3. Not found: it renders `fallbackComponent` with the same props, minus the `data-ll-*` attributes. `localessInit()` takes the component,
   the Vite plugin the path of its file.
4. Not found, and `fallbackComponent: false`: it renders nothing and logs nothing. An element you put around each block, such as an `<li>`,
   stays.
5. Not found, and no `fallbackComponent`: it renders a message naming the schema and the component it needs ("No component for schema
   **teaser-card**. Add a **TeaserCard** component to `componentsDir`, or register one for **teaser-card** in `components`."), and warns the
   same in the console, once per schema.

Props type: `LocalessComponentProps<T>`. It forwards `ref`. It needs no sync setup and works in Server Components. In `/ssr` the same
component is called `LocalessServerComponent` and adds no `data-ll-*` attributes.

## Writing a schema component

Each registered component receives `LocalessSchemaProps<T>`: `data`, the optional maps `links`, `references` and `assets` (each `undefined`
unless the content was fetched with `resolveLink`, `resolveReference` or `resolveAsset`), and `locale`, the locale the content was fetched
in as the API resolved it (`content.locale`), for formatting dates and numbers. A schema component holds no hooks, so it may import from any
entry point and render in a Server or a Client Component; import from the one the rest of the app uses. Spread `localessEditable(data)` on
its root element and `localessEditableField` on the fields an editor should be able to click.

```tsx
import { LocalessComponent, localessEditable, localessEditableField, resolveAsset } from '@localess/react';
import type { LocalessSchemaProps } from '@localess/react';
import type { HeroSection as HeroSectionData } from './.localess/localess';

export default function HeroSection({ data, links, references, assets, locale }: LocalessSchemaProps<HeroSectionData>) {
  return (
    <section {...localessEditable(data)}>
      <h1 {...localessEditableField<HeroSectionData>('title')}>{data.title}</h1>
      {data.date && <time dateTime={data.date}>{new Date(data.date).toLocaleDateString(locale)}</time>}
      {data.image?.uri && <img src={resolveAsset(data.image)} alt={data.imageAlt} />}
      {data.cta && <LocalessComponent data={data.cta} links={links} references={references} assets={assets} locale={locale} />}
    </section>
  );
}
```

Render nested blocks with `LocalessComponent` too, and pass `links`, `references`, `assets` and `locale` down at every level: a child block
resolves its links, references and asset metadata from them, and formats with the locale. `LocalessDocument` passes them to the top block.

```tsx
<main {...localessEditable(data)}>
  {data.sections?.map(section => (
    <LocalessComponent key={section._id} data={section} links={links} references={references} assets={assets} locale={locale} />
  ))}
</main>
```

### Editor attributes

- `localessEditable(data)` returns `data-ll-id` and `data-ll-schema` for a block's root element.
- `localessEditableField<T>('fieldName')` returns `data-ll-field`; the type parameter limits the name to fields of `T`.

They always return their attributes, whether or not sync is on. Outside the Visual Editor they do nothing, so leave them in production.

## `LocalessDocument`

Takes the whole `Content<T>` your server fetched as `document`, renders `document.data` with `LocalessComponent` (passing `links`,
`references`, `assets` and `document.locale`), and applies live edits to it, with the links, references and assets they
[point to](visual-editor.md#links-references-and-assets-in-an-edit). It does not fetch.

| Prop       | Type                                                      | Required |
| ---------- | --------------------------------------------------------- | -------- |
| `document` | `Content<T>` (from `getContentBySlug` / `getContentById`) | Yes      |
| `ref`      | `React.Ref<HTMLElement>`                                  | No       |

There are two implementations:

- **`@localess/react/rsc`**: a Server Component. Use it in Next.js App Router. Live edits arrive through a Server Action; it needs a running
  server, not `output: 'export'`. See [visual-editor.md](visual-editor.md#how-rsc-live-editing-works).
- **`@localess/react`**: a client component that renders `document.data` and applies `input` and `change` events for its own `document.id`,
  until it is given another document, as a router does when a link leads to another page of the same route. Render it in a `'use client'`
  file. It reads the registry and the sync flag of the browser's module graph, so it needs a client-side `localessInit()` (see
  [prerendering.md](prerendering.md#live-editing-on-a-static-export)).

```tsx
import { getLocalessClient, LocalessDocument } from '@localess/react/rsc';
import type { Page } from './.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await getLocalessClient().getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <LocalessDocument document={content} />;
}
```

In `/ssr` the equivalent without live editing is `LocalessServerDocument`.

## `useLocalessContent`

Fetches a document by slug in the browser, applies live edits to it when sync is on, and says whether it is loading, found, missing or
failed. Use it for a client-rendered page (a Vite SPA), which has no server to answer a 404 or an outage.

```typescript
useLocalessContent<T extends ContentData = ContentData>(
  slug: string | string[],             // an array is joined with '/': ['blog', 'post'] → 'blog/post'
  options?: UseLocalessContentOptions, // = ContentFetchParams: locale, version, resolveLink, resolveReference, resolveAsset
): UseLocalessContentResult<T>
```

| `status`    | When                                                          | Also holds                         |
| ----------- | ------------------------------------------------------------- | ---------------------------------- |
| `loading`   | The fetch for the current slug and options is in flight       | nothing                            |
| `ready`     | The document arrived                                          | `content`, with live edits applied |
| `not-found` | Localess has no published document at the slug (`404`)        | `error`, the `LocalessApiError`    |
| `error`     | Anything else: Localess is down, the network, a token problem | `error`, what the client threw     |

- When the slug or `options` change, it is `loading` again until the new document arrives: it never returns the previous page's document.
- `options` is compared by value, so an inline object does not refetch on every render.
- Applies `input` / `change` events only for the fetched document's `id`.
- It logs nothing itself; the client logs a failed request.
- It uses `getLocalessClient()` in the browser, so the `localessInit()` it relies on runs in the browser, where every visitor can read its
  token: use a Public token.

```tsx
import { LocalessDocument, useLocalessContent } from '@localess/react';
import type { Page } from './.localess/localess';

export function ContentPage({ slug, locale }: { slug: string; locale: string }) {
  const result = useLocalessContent<Page>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
  switch (result.status) {
    case 'loading':
      return null;
    case 'ready':
      return <LocalessDocument document={result.content} />;
    case 'not-found':
      return <NotFound />;
    case 'error':
      return <p role="alert">The content could not be loaded. Try again later.</p>;
  }
}
```

## `useLocaless`

Fetches a document by slug in the browser, and applies live edits to it when sync is on. It returns `useLocalessContent`'s `content`, so it
cannot tell loading from a missing page or a failure: use it where a server already fetched the content, as `useLocaless(…) ?? initial`.

```typescript
useLocaless<T extends ContentData = ContentData>(
  slug: string | string[],      // an array is joined with '/': ['blog', 'post'] → 'blog/post'
  options?: UseLocalessOptions, // = ContentFetchParams: locale, version, resolveLink, resolveReference, resolveAsset
): Content<T> | undefined
```

- Returns `undefined` while the fetch for the current slug and options runs, and if it fails (the error is logged). It never returns the
  previous slug's document.
- `options` is compared by value, so an inline object does not refetch on every render.
- Applies `input` / `change` events only for the fetched document's `id`: its `data`, and the `links`, `references` and `assets` you asked
  for.
- It uses `getLocalessClient()` in the browser, so the `localessInit()` it relies on runs in the browser, where every visitor can read its
  token: use a Public token.

```tsx
'use client';
import { LocalessComponent, useLocaless } from '@localess/react';
import type { Page } from './.localess/localess';

export function PageView({ slug }: { slug: string }) {
  const content = useLocaless<Page>(slug, { locale: 'en', resolveLink: true });
  if (!content) return <div>Loading…</div>;
  return (
    <main>
      {content.data.body.map(item => (
        <LocalessComponent key={item._id} data={item} links={content.links} references={content.references} />
      ))}
    </main>
  );
}
```

To render server-fetched content first and switch to the hook's result once it loads, see
[visual-editor.md](visual-editor.md#patterns-for-a-server-fetched-page).

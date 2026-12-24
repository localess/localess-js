# Rendering content: `LocalessComponent`, `LocalessDocument`

## Which one

|                  | `LocalessComponent`                  | `LocalessDocument`                      |
| ---------------- | ------------------------------------ | --------------------------------------- |
| Live editing     | No (marks elements for the editor)   | Yes                                     |
| Server Component | Yes                                  | `/rsc` version: yes. Default export: no |
| Use for          | Rendering one block and its children | A page: the whole document you fetched  |

Neither fetches: give them what your page fetched, on the server ([setup.md](setup.md#fetching-content-with-the-client)) or in the browser,
as the page of your framework shows ([nextjs.md](nextjs.md), [react-router.md](react-router.md), [tanstack-start.md](tanstack-start.md),
[vite.md](vite.md)).

## `LocalessComponent`

Renders one content block with the component registered for its schema.

```tsx
import { LocalessComponent } from '@localess/react';

<LocalessComponent data={content.data} links={content.links} references={content.references} assets={content.assets} />;
```

1. It reads `data._schema` and looks up the registered component.
2. Found: it renders that component with `data`, `links`, `references`, `assets`, `locale`, any extra props you pass, and the `data-ll-id` /
   `data-ll-schema` attributes the Visual Editor uses.
3. Not found: it renders `fallbackComponent` with the same props, the `data-ll-*` attributes included. `defineLocaless()` takes the
   component, the Vite plugin the path of its file.
4. Not found, and `fallbackComponent: false`: it renders nothing and logs nothing. An element you put around each block, such as an `<li>`,
   stays.
5. Not found, and no `fallbackComponent`: it renders a message naming the schema and the component it needs ("No component for schema
   **teaser-card**. Add a **TeaserCard** component to `componentsDir`, or register one for **teaser-card** in `components`."), with the
   `data-ll-*` attributes, so an editor can click it to select the block, and warns the same in the console, once per schema.

Props type: `LocalessComponentProps<T>`. It forwards `ref`. It needs no sync setup and works in Server Components. In `/ssr` the same
component is called `LocalessServerComponent` and adds no `data-ll-*` attributes.

## Writing a schema component

Each registered component receives `LocalessSchemaProps<T>`: `data`, the optional maps `links`, `references` and `assets` (each `undefined`
unless the content was fetched with `resolveLink`, `resolveReference` or `resolveAsset`), and `locale`, the locale the content was fetched
in as the API resolved it (`content.locale`), for formatting dates and numbers. Import from `@localess/react`, which works in every app, a
Next.js static export included; in App Router, keep the component [on the server](#interactive-blocks-in-nextjs-app-router). Spread
`localessEditable(data)` on its root element and `localessEditableField` on the fields an editor should be able to click.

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
      {data.button && <LocalessComponent data={data.button} links={links} references={references} assets={assets} locale={locale} />}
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

### Interactive blocks in Next.js App Router

Keep schema components Server Components. The server's `defineLocaless()` does not reach `'use client'` files, so in one `resolveAsset()`
returns `''` and a nested `LocalessComponent` finds no component. For state or event handlers, keep the block on the server and pass the
resolved URLs and the rendered children to a small `'use client'` component:

```tsx
// components/localess/gallery.tsx (Server Component), registered in defineLocaless()
import { LocalessComponent, localessEditable, resolveAsset } from '@localess/react';
import type { LocalessSchemaProps } from '@localess/react';
import type { Gallery as GalleryData } from '../../.localess/localess';
import { Carousel } from './carousel';

export default function Gallery({ data, links, references, assets, locale }: LocalessSchemaProps<GalleryData>) {
  return (
    <section {...localessEditable(data)}>
      <Carousel images={data.images?.map(image => resolveAsset(image, { w: 800 })) ?? []}>
        {data.items?.map(item => (
          <LocalessComponent key={item._id} data={item} links={links} references={references} assets={assets} locale={locale} />
        ))}
      </Carousel>
    </section>
  );
}
```

```tsx
// components/localess/carousel.tsx
'use client';
import { useState } from 'react';

export function Carousel({ images, children }: { images: string[]; children?: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  return (
    <div>
      {images.length > 0 && <img src={images[index]} alt="" onClick={() => setIndex((index + 1) % images.length)} />}
      {children}
    </div>
  );
}
```

In the Visual Editor the click selects the block, so the carousel stays on its first image there:
[visual-editor.md](visual-editor.md#clicks-in-the-editor).

The exception is a page that renders its blocks in the browser and calls `defineLocaless()` there, such as
[live editing on a static export](nextjs.md#live-editing-on-a-static-export): there every block is client code and may hold hooks.

### Editor attributes

- `localessEditable(data)` returns `data-ll-id` and `data-ll-schema` for a block's root element.
- `localessEditableField<T>('fieldName')` returns `data-ll-field`; the type parameter limits the name to fields of `T`.

They always return their attributes, whether or not sync is on. Outside the Visual Editor they do nothing, so leave them in production.

## `LocalessDocument`

Takes the whole `Content<T>` you fetched as `document`, renders `document.data` with `LocalessComponent` (passing `links`, `references`,
`assets` and `document.locale`), and applies live edits to it, with the links, references and assets they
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
  file. It reads the registry and the sync flag of the browser's module graph, so it needs a client-side `defineLocaless()` (see
  [nextjs.md](nextjs.md#live-editing-on-a-static-export)).

```tsx
import { LocalessDocument } from '@localess/react/rsc';
import { client } from '@/lib/localess';
import type { Page } from './.localess/localess';

export default async function HomePage({ params }: { params: Promise<{ locale?: string }> }) {
  const { locale } = await params;
  const content = await client.getContentBySlug<Page>('home', {
    locale,
    resolveLink: true,
    resolveReference: true,
  });
  return <LocalessDocument document={content} />;
}
```

In `/ssr` the equivalent without live editing is `LocalessServerDocument`.

# Rendering to HTML

```bash
npm install @localess/richtext
```

Node.js 24 or later on the server; any browser or edge runtime. In a framework app, use the framework package's `LocalessRichText` instead:
it calls this renderer for you.

## `renderRichTextToHtml(input, options?)`

```ts
import { renderRichTextToHtml } from '@localess/richtext';

const html = renderRichTextToHtml(content.data?.body);
```

`input` is a `LocalessRichTextInput`: a whole document (`{ type: 'doc', content }`), one node, an array of nodes, or a field value as
fetched (`ContentRichText`, from `@localess/model`), with no cast. `null`, `undefined`, and a value that is none of those render `''`, so an
empty field needs no check. It never throws: inside a document, an entry that is not a node (`null`, a string) is skipped, a `content` that
is not an array renders as empty, and so does a `text` node without `text`.

The output is the HTML TipTap's `generateHTML` produces for the Localess editor's extensions, byte for byte (a test checks it), except for
the URL check below, tables, a link's `title`, an ordered list's `type`, an `alt` on every image, an image that is alone in its paragraph,
and the empty paragraph a list item starts with before another block.

## What each node becomes

| Node                        | HTML                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------- |
| `doc`                       | its content, no element                                                                             |
| `paragraph`                 | `<p>`; none around an image that is its only content                                                |
| `heading`                   | `<h1>` to `<h6>` from `attrs.level`; any other level `<h1>`                                         |
| `bulletList`, `orderedList` | `<ul>`, `<ol>`; `start` only when set and not `1`                                                   |
| `listItem`                  | `<li>`; an empty first paragraph with another kind of block after it is left out                    |
| `codeBlock`                 | `<pre><code>`, with `class="language-x"` on `<code>` from `attrs.language`                          |
| `blockquote`                | `<blockquote>`                                                                                      |
| `horizontalRule`            | `<hr>`, with no closing tag                                                                         |
| `image`                     | `<img>` with `src`, `alt` (`""` without one) and `title`                                            |
| `hardBreak`                 | `<br>`                                                                                              |
| `table`                     | `<table>`: the leading rows of only `tableHeader` in a `<thead>`, the rest in a `<tbody>`           |
| `tableRow`                  | `<tr>`                                                                                              |
| `tableHeader`, `tableCell`  | `<th>`, `<td>`, with `colspan`, `rowspan` and `align`; a cell that holds one paragraph has no `<p>` |
| `text`                      | its text, escaped                                                                                   |

| Mark        | HTML                                                                             |
| ----------- | -------------------------------------------------------------------------------- |
| `bold`      | `<strong>`                                                                       |
| `italic`    | `<em>`                                                                           |
| `strike`    | `<s>`                                                                            |
| `underline` | `<u>`                                                                            |
| `code`      | `<code>`                                                                         |
| `link`      | `<a>` with `target`, `rel`, `href`, `class` in that order; empty values left out |

The editor always stores an image inside a paragraph or a heading. One that is alone in its paragraph takes the paragraph's place, so a
renderer or component for it can return a `<figure>`, which a `<p>` cannot hold; attributes and renderers of `paragraph` do not apply to it.

Adjacent text nodes that share marks share one element, as in the editor: `<strong>a<em>b</em></strong>`, and one `<a>` for a link that
spans differently formatted text, images and line breaks.

**An unknown type** (a node or mark the editor adds later) is skipped, with a `console.warn` once per type per call, silent when
`process.env.NODE_ENV === 'production'`. An unknown mark's text is kept. A custom renderer for the type renders it instead.

## Escaping and links

- **Text** is escaped `&`, `<`, `>`; **attribute values** `&`, `"`, `<`, `>`. So the output is safe to insert as HTML.
- **A link's `href`** passes `sanitizeUrl`: `http:`, `https:`, `mailto:`, `tel:` and URLs with no scheme (`/about`, `#top`, `?q=1`,
  `//cdn.example.com`) are kept. A link with any other scheme (`javascript:`, `data:`, `vbscript:`), or with an empty `href`, renders as its
  text, with no `<a>`. An image's `src` passes the same check: one that is refused or empty renders as its `alt` text. The check first
  strips what browsers ignore in a URL (control characters and spaces at the ends, tabs and newlines anywhere), so `java\tscript:` is caught
  too.

## Attributes

`options.attributes` adds attributes to the default elements, at every depth:

```ts
import { type LocalessRichTextAttributes, renderRichTextToHtml } from '@localess/richtext';

const attributes: LocalessRichTextAttributes = {
  link: { class: 'link' },
  heading: ({ text }) => ({ id: text.toLowerCase().replaceAll(' ', '-') }),
  h1: { class: 'title' },
};

const html = renderRichTextToHtml(content.data?.body, { attributes });
```

An entry is an object, or a function of the element's props (`href` of a link, `level` and `text` of a heading, `language` and `text` of a
code block, `start` of an ordered list, `src`, `alt`, `title` and `asset` of an image, `align` of a table cell). A `class` is added to the
one set in the editor, any other value replaces the editor's, and `null` leaves the attribute out (`target: null`). A code block's
attributes go on its `<pre>`, and a link's `href` and an image's `src` are checked like the content's. A table's `<thead>` and `<tbody>` get
none. A heading takes those of `heading`, then those of its level (`h1` to `h6`), which win. A type with an entry in `renderers` ignores
`attributes`. Values (`LocalessRichTextAttributeValues`) are strings or numbers, and are escaped; the props a function gets are
`LocalessRichTextComponentProps`.

### Links inside the text

An editor types the address of a link in rich text; it cannot point to a document. So it does not follow a page that is renamed, and it has
no locale unless the editor typed one. Use a link field where that matters. The editor also stores every link with `target="_blank"` and
`rel="noopener noreferrer nofollow"`, those to your own pages too: they open in a new tab, and search engines are told not to follow them.
Take both off for your own pages:

```ts
const html = renderRichTextToHtml(content.data?.body, {
  attributes: { link: ({ href }) => (/^\/(?!\/)/.test(href) ? { target: null, rel: null } : {}) },
});
```

### A table of contents

`componentProps(node)` gives a heading's `level` and `text`, the same `text` an `attributes.heading` function gets. Build both ids with one
function, and they match:

```ts
import { componentProps, escapeAttr, escapeHtml, normalizeInput, renderRichTextToHtml } from '@localess/richtext';

const headingId = (text: string) => text.toLowerCase().replaceAll(' ', '-');

const headings = normalizeInput(content.data?.body)
  .filter(node => node.type === 'heading')
  .map(node => componentProps(node)); // [{ level: 2, text: 'Our team' }, …]

const toc = headings.map(({ text }) => `<li><a href="#${escapeAttr(headingId(text))}">${escapeHtml(text)}</a></li>`).join('');
const html = renderRichTextToHtml(content.data?.body, { attributes: { heading: ({ text }) => ({ id: headingId(text) }) } });
```

It lists the headings at the top level, not those inside a quote or a table.

## Images of an asset

An `image` can show an asset of the space instead of a plain `src`: `{ type: 'image', attrs: { asset: { kind: 'asset', uri }, alt } }`. The
content holds no address, so `options.assetLink` builds it. The client's `assetLink` fits as it is:

```ts
import { localessAssets } from '@localess/client';
import { renderRichTextToHtml } from '@localess/richtext';

const assets = localessAssets({ origin: 'https://cms.example.com', spaceId: 'YOUR_SPACE_ID' });

renderRichTextToHtml(content.data?.body, { assetLink: assets.assetLink });
renderRichTextToHtml(content.data?.body, { assetLink: asset => assets.assetLink(asset, { w: 1200, f: 'webp' }) });
```

Without `assetLink`, or when it returns `''`, the image uses its `src` if it has one, else it renders as its `alt` text, with a
`console.warn` once per call (silent in production). The address passes the same check as a `src`. A renderer and an `attributes` function
get it as `src`, and `asset` with it:

```ts
const attributes: LocalessRichTextAttributes = {
  image: ({ asset }) => (asset ? { srcset: [400, 800].map(w => `${assets.assetLink(asset, { w })} ${w}w`).join(', ') } : {}),
};
```

## Custom renderers

`options.renderers` maps a node or mark type to a function that returns the HTML for it:

```ts
import { escapeAttr, renderRichTextToHtml, resolveHeadingTag, type LocalessRichTextRenderers } from '@localess/richtext';

const renderers: LocalessRichTextRenderers<string> = {
  heading: ({ attrs, children }) => {
    const tag = resolveHeadingTag(attrs); // 'h1' to 'h6', whatever the content holds
    return `<${tag} class="title">${children}</${tag}>`;
  },
  link: ({ attrs, children }) => `<a class="app-link" href="${escapeAttr(attrs?.href ?? '')}">${children}</a>`,
};

const html = renderRichTextToHtml(content.data?.body, { renderers });
```

A renderer gets `LocalessRichTextRendererProps<string>`:

| Prop                |                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------- |
| `type`              | the node or mark type                                                                 |
| `attrs`             | its attributes; a `link`'s `href` and an `image`'s `src` are checked, and never empty |
| `text`, `marks`     | for a `text` node                                                                     |
| `content`           | the child nodes, as JSON                                                              |
| `children`          | the children, already rendered to HTML; for a `table`, its `<thead>` and `<tbody>`    |
| `context.renderers` | your map without the current type                                                     |
| `context.assetLink` | the `assetLink` option                                                                |

- **Escape what you insert.** The string you return goes into the output unchanged: `escapeHtml` for text, `escapeAttr` for attribute
  values, `sanitizeUrl` for a URL that is not `attrs.href` or `attrs.src`. Every other attribute comes from the content unchecked: take a
  heading's tag from `resolveHeadingTag(attrs)`, never from `attrs.level`, which can hold HTML.
- **`h1` to `h6`** override one heading level, before `heading`.
- **A renderer applies at every depth:** `children` holds a list inside your list rendered by your renderer too.
- **Rendering your own node again:** call `renderRichTextToHtml(content, context)`. Its `renderers` has your renderer removed, so it does
  not call itself forever. A mark renderer gets the map unchanged.
- **A `text` renderer** gets the escaped text as `children`, and text nodes are no longer grouped by their marks in that call.
- **A key for a type the model does not have** renders that type: the way to support a node the editor adds before this package does.

# Building a renderer for another framework

The framework packages that render to native elements (`@localess/react`, `@localess/vue`, `@localess/svelte`, `@localess/astro`,
`@localess/angular`) are built from the helpers below, so every Localess renderer produces the same structure. A renderer for another
framework uses them too, and checks itself against the shared fixtures. To render to an HTML string, call `renderRichTextToHtml` instead
(`docs/rendering.md`).

## With a template: `buildRichTextTree`

When a template creates the elements, as in Svelte, Astro and Angular, `buildRichTextTree(input, { components, attributes, assetLink })`
does every step below and returns what to render, as a list of `RichTextTreeNode`:

| `kind`        | Fields                           | Render                                                                                            |
| ------------- | -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `'text'`      | `text`                           | the text, escaped by your framework                                                               |
| `'element'`   | `tag`, `attrs`, `children`       | the element, with `attrs` set as they are; `children` is empty for a void tag (`hr`, `img`, `br`) |
| `'component'` | `component`, `props`, `children` | the entry of `components` as you passed it, with `props` (step 5) and its own children            |

Marks are merged, `attributes` are merged over the editor's, URLs are checked, tables are arranged, and a type nothing renders is left out
with a warning. The template recurses over `children`; `@localess/svelte`'s `LocalessRichText.svelte`, in the localess-js repository, is the
reference. Where a function creates the elements, as in React and Vue, the steps let you use the framework's own merge and keys.

## The steps

1. **Flatten the input:** `normalizeInput(input, { withKeys, assetLink })` returns the list of top-level nodes
   (`LocalessRichTextNodeWithKey[]`) for a document, a node, an array or a `ContentRichText`; anything else gives `[]`, and entries that are
   not nodes (`null`, a string) are dropped. With `withKeys: true` each node, at every depth, gets a `_key` (`paragraph-1`, `text-3`: type
   and a count per type), for frameworks that key their children, and the copy is arranged for rendering at every depth: no entry that is
   not a node, `content` always an array, a table's rows grouped under `thead` and `tbody` nodes, a cell with one paragraph holding that
   paragraph's content, and an image of an asset with the address `assetLink` gives it as its `src`, and one without a usable `src` replaced
   by its `alt` text. Use it, so a walker needs no checks of its own.
2. **Look up the default element:** `NODE_RENDER_MAP[type]` and `MARK_RENDER_MAP[type]` hold a `RichTextRenderSpec`; for a heading,
   `resolveHeadingTag(attrs)` gives `h1` to `h6`.

   | Spec                                          | Meaning                                                                          |
   | --------------------------------------------- | -------------------------------------------------------------------------------- |
   | `null` (nodes only)                           | no element: render the children (`doc`, `text`)                                  |
   | key missing                                   | an unknown type: skip it, or call a custom renderer for it                       |
   | `{ tag, content: true }`                      | one element with the children inside                                             |
   | `{ resolve, content: true }`                  | the tag comes from `resolve(attrs)`                                              |
   | `{ tag, void: true }`                         | an element with no children and no closing tag (`hr`, `img`, `br`)               |
   | `{ tag, children: [{ tag, content: true }] }` | nested elements; the attributes go on the one with `content` (`pre` then `code`) |

3. **Compute the attributes:** `processAttrs(type, attrs, { attrMap })` returns the attributes to set, in TipTap's order, with empty values
   left out and a link's `href` or an image's `src` cleaned by `sanitizeUrl`. `attrMap` renames them: `{ class: 'className' }` for React.

   To support the `attributes` option, `resolveAttributes(element, attributes, { attrMap })` returns a list of objects to merge over them in
   order, with `mergeAttributes(attrs, list, { attrMap })` or your framework's own merge: join the class, replace the rest, leave out `null`
   and `undefined`. For nested elements, they go on the outer one (`pre`).

4. **Group inline nodes by their marks:** collect a run of adjacent nodes for which `isInlineNode(node)` is true (`text`, `image`,
   `hardBreak`) and pass it to `buildMarkTree(run)`. It returns `MarkTreeSegment[]`: `MarkTreeText` (`{ kind: 'text', text }`),
   `MarkTreeMark` (`{ kind: 'mark', mark, children }`) and `MarkTreeNode` (`{ kind: 'node', node }`, an image or a line break to render as
   any node), with adjacent ones that share a mark under one segment, as the editor renders it. A missing `text` reads as `''`; entries of
   `marks` that are not marks are dropped, and so is a `link` with no usable `href` (empty, or refused by `sanitizeUrl`): its text stays.
   `marksEqual(a, b)` is the comparison it uses.
5. **Custom renderers:** find one with `resolveOverride(element, overrides)`, which returns `{ key, override }`: for a heading, the entry of
   its level (`h1` to `h6`) before `heading`. Render the children with the whole override map, so an override applies at every depth, then
   call the renderer.
   - **A component** gets `componentProps(element, { attrMap })`: flat props to spread onto an element, a fixed set per type
     (`LocalessRichTextComponentProps`), plus its children. A type the model does not have gets `{ attrs }`, one object, because spreading
     attributes that come from content could set any prop. Pass nothing else: a function would break React's client components.
   - **A string renderer** gets the node or mark from `sanitizeElement(element)`, in which every link `href` and image `src` is checked,
     with `children` and `context.renderers`, the map without `key`, so it can render its own node again without calling itself.
6. **Text:** escape it with your framework's own text output, or with `escapeHtml` when you build strings.

`@localess/react`'s `src/core/richtext.ts`, in the localess-js repository, is the reference walker.

## The shared fixtures: `@localess/richtext/test-utils`

```ts
import { richTextFixtures } from '@localess/richtext/test-utils';
import { describe, expect, it } from 'vitest';

describe.each(richTextFixtures)('$title', ({ input, expected }) => {
  it('renders the expected HTML', () => {
    expect(toHtml(render(input))).toBe(expected);
  });
});
```

`richTextFixtures` is a `RichTextFixture[]`: `{ title, input, expected, parity }`. Every Localess renderer must produce exactly `expected`
for every `input`; a renderer that goes through a real DOM compares the DOM's HTML. `parity: true` marks the fixtures that also equal
TipTap's `generateHTML`; the others record the deliberate differences (link `href` checking). Compare with `toBe`, never `toContain`: a
looser check hides exactly the differences the corpus exists to catch.

`richTextAttributesFixtures` (`RichTextAttributesFixture[]`: `{ title, input, attributes, expected }`) does the same for the `attributes`
option.

`richTextAssetFixtures` holds images that show an asset, to render with `assetLink: richTextAssetLink`.

`richTextMarkdownFixtures` and `richTextMarkdownAttributesFixtures` are the same two for the nodes only parsed content has: images, line
breaks and tables. The one formatting difference from TipTap they record is a table's (`docs/rendering.md`).

The fixtures have their own entry point, so they never reach an app's bundle; import them in tests only.

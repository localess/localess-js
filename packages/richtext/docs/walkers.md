# Building a renderer for another framework

The framework packages that render to native elements (`@localess/react` to React elements, `@localess/vue` to VNodes) are built from the
helpers below, so every Localess renderer produces the same structure. A renderer for another framework uses them too, and checks itself
against the shared fixtures. To render to an HTML string, call `renderRichTextToHtml` instead (`docs/rendering.md`).

## The steps

1. **Flatten the input:** `normalizeInput(input, { withKeys })` returns the list of top-level nodes (`LocalessRichTextNodeWithKey[]`) for a
   document, a node, an array or a `ContentRichText`; anything else gives `[]`, and entries that are not nodes (`null`, a string) are
   dropped. With `withKeys: true` each node, at every depth, gets a `_key` (`paragraph-1`, `text-3`: type and a count per type), for
   frameworks that key their children, and the copy is cleaned at every depth: no entry that is not a node, and `content` always an array.
   Use it, so a walker needs no checks of its own.
2. **Look up the default element:** `NODE_RENDER_MAP[type]` and `MARK_RENDER_MAP[type]` hold a `RichTextRenderSpec`; for a heading,
   `resolveHeadingTag(attrs)` gives `h1` to `h6`.

   | Spec                                          | Meaning                                                                          |
   | --------------------------------------------- | -------------------------------------------------------------------------------- |
   | `null` (nodes only)                           | no element: render the children (`doc`, `text`)                                  |
   | key missing                                   | an unknown type: skip it, or call a custom renderer for it                       |
   | `{ tag, content: true }`                      | one element with the children inside                                             |
   | `{ resolve, content: true }`                  | the tag comes from `resolve(attrs)`                                              |
   | `{ tag, void: true }`                         | an element with no children and no closing tag (`hr`)                            |
   | `{ tag, children: [{ tag, content: true }] }` | nested elements; the attributes go on the one with `content` (`pre` then `code`) |

3. **Compute the attributes:** `processAttrs(type, attrs, { attrMap })` returns the attributes to set, in TipTap's order, with empty values
   left out and a link's `href` checked by `sanitizeUrl`. `attrMap` renames them: React passes `{ class: 'className' }`.
4. **Group text by its marks:** collect a run of adjacent `text` nodes and pass it to `buildMarkTree(run)`. It returns `MarkTreeSegment[]`:
   `MarkTreeText` (`{ kind: 'text', text }`) and `MarkTreeMark` (`{ kind: 'mark', mark, children }`), with adjacent text that shares a mark
   under one segment, as the editor renders it. A missing `text` reads as `''`, and entries of `marks` that are not marks are dropped.
   `marksEqual(a, b)` is the comparison it uses.
5. **Custom renderers:** before you call one, pass the node or mark through `sanitizeElement(element)`: a `link` comes back with its `href`
   checked, anything else unchanged. Give the renderer the map without its own type as `context.renderers`, as `renderRichTextToHtml` does,
   so it can render its own children without calling itself.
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

The fixtures have their own entry point, so they never reach an app's bundle; import them in tests only.

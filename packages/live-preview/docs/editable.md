# Editable attributes

The Visual Editor maps a click in the preview back to the block it belongs to through `data-ll-*` attributes on your elements. The sync
script reads them; your code only writes them.

```typescript
import { localessEditable, localessEditableField } from '@localess/live-preview';

localessEditable(block);
// { 'data-ll-id': block._id, 'data-ll-schema': block._schema }

localessEditableField<Hero>('title');
// { 'data-ll-field': 'title' }
```

## `localessEditable(block)`

Takes any object with `_id` and `_schema` (`ContentDataSchema`): the document's `data`, or a block nested in it, as fetched. Put the
attributes on the element that wraps the block, so a click anywhere inside it selects the block.

## `localessEditableField<T>(name)`

Marks the element that shows one field of a block, so the editor can open that field. With a type argument, `name` must be a field of `T`
other than `_id` and `_schema`: a typo is a compile error. Without one, any string is accepted.

## Putting them on elements

Both return plain objects, so they spread into any template:

```tsx
<section {...localessEditable(hero)}>
  <h1 {...localessEditableField<Hero>('title')}>{hero.title}</h1>
</section>
```

```typescript
// Without a framework
const section = document.createElement('section');
for (const [name, value] of Object.entries(localessEditable(hero))) section.setAttribute(name, value);
```

They need no configuration and no sync. Outside the editor nothing reads them, so render them always rather than only on the preview
deployment; that also keeps server and client output the same.

## Clicks in the editor

In the Visual Editor a click selects a block, instead of doing what it does on your site:

- **Nothing inside a block reacts to a click.** The editor's script takes the click first: a link does not open, a click listener does not
  run, and an accordion, tabs or a carousel stay as they first rendered. The page's own data is a block too, so this is true of everything
  it renders. A header or footer outside it, with no `data-ll-id` around it, works as on the site. Only clicks are taken: hovering,
  scrolling, dragging and timers work.
- **What a click would reveal, editors cannot reach.** Show it in the editor from the start, for example every item of an accordion open.
  After the page has loaded in the browser, `window.self !== window.top` tells you that it is in a frame.
- **A field is selected inside its block.** Put `data-ll-field` on an element inside the one with `data-ll-id`: on the same element a click
  selects the block, and outside every block it does nothing.
- **Only the open document can be selected.** A block of a referenced document selects nothing: editors open that document instead.
- **The script changes how blocks look:** outlines, a highlight under the cursor, `min-height: 5px` on a block with almost no height, and a
  toolbar on the selected block that moves, duplicates or deletes it. None of it is on your site.

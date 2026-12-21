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

# Field kinds

Every field has `name` and `kind`, and optionally `displayName`, `description`, `required`, `deprecated` and `deprecatedDescription`. Every
kind except `reference`, `references`, `schema` and `schemas` also takes `translatable`; on those four it is a compile error and, when
`true`, a `validate()` error, because the editor never translates them. So is any property another kind has, such as `maxValues` on an
`asset`: each kind takes only its extra properties in the table below.

A translatable field fetched in a locale with no value of its own returns the default locale's value (an empty string is a value). A field
that is not translatable has one value for every locale.

`deprecated: true` marks a field on its way out, on every kind: content still has it, the editor shows `deprecatedDescription` with it, and
nobody has to fill it, so it can't be `required`. See [Deprecating](defining.md#deprecating).

A `required: true` field is a non-optional key of the inferred content type, unless it is `deprecated` or only deprecated schemas or values
could fill it; every other field is optional. The editor checks `required` in the default locale only: in another locale a translatable
field may stay empty, and is served the default locale's value.

`minLength` and `maxLength` check a value, not its absence: an empty field that is not `required` passes a `minLength`. In another locale
they check that locale's own value. On `richtext` they count the text's characters, not the stored document. A `richtext` field an editor
emptied holds no value, so in another locale it falls back to the default locale's value, as an emptied `text` translation does. On
`markdown` they count the markdown source, syntax included (`**bold**` is 8 characters), and the editor's visual mode does not stop typing
at `maxLength`: Save refuses the value.

| Kind                           | Extra properties                                                                                                                                                                                                    | Inferred type                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `text`, `textarea`, `markdown` | `minLength?`, `maxLength?`                                                                                                                                                                                          | `string`                               |
| `richtext`                     | `minLength?`, `maxLength?`                                                                                                                                                                                          | `ContentRichText`                      |
| `number`                       | `minValue?`, `maxValue?`                                                                                                                                                                                            | `number`                               |
| `date`, `datetime`             | `minDate?`, `maxDate?`: the earliest and latest value, both allowed, in the field's own format without a time zone: `YYYY-MM-DD` for `date`, `YYYY-MM-DDTHH:mm` for `datetime`                                      | `string`                               |
| `color`                        | none                                                                                                                                                                                                                | `string`                               |
| `boolean`                      | none                                                                                                                                                                                                                | `boolean`                              |
| `option`                       | `source` (required): an enum definition or its id                                                                                                                                                                   | the enum's values as a literal union   |
| `options`                      | `source` (required), `minValues?`, `maxValues?`                                                                                                                                                                     | an array of that union                 |
| `link`                         | none                                                                                                                                                                                                                | `ContentLink`                          |
| `reference`                    | `path?`: limits what an editor can pick to the documents under that folder, at any depth, given as its full slug (`'venues'`, `'blog/authors'`); the picker opens there. A path that names no folder limits nothing | `ContentReference`                     |
| `references`                   | `path?`, as above, `minValues?`, `maxValues?`. Each document once, in the order the editor drags them into                                                                                                          | `ContentReference[]`                   |
| `asset`                        | `fileType?: AssetFileType`: the one file type the editor's picker offers; absent, any file                                                                                                                          | `ContentAsset`                         |
| `assets`                       | `fileType?`, as above, `minValues?`, `maxValues?`. Each file once, in the order the editor drags them into                                                                                                          | `ContentAsset[]`                       |
| `schema`                       | `schemas` (required): `node` definitions or their ids, at least one                                                                                                                                                 | the content type of the listed schemas |
| `schemas`                      | `schemas` (required), as above, `minValues?`, `maxValues?`                                                                                                                                                          | an array of it                         |

`AssetFileType` is `'any' | 'image' | 'video' | 'text' | 'audio' | 'application'`. `fileType` limits the picker; a file picked before it was
set or changed stays (the editor flags it), so check `type` on the resolved asset before rendering an `image` field as `<img>`. A file can
be deleted while documents still point at it: the `assets` a fetch with `resolveAsset` returns then has no `assets[uri]`, and a URL built
from its id returns 404.

A `textarea` value keeps the editor's line breaks as `\n`. HTML collapses them, so render it with `white-space: pre-line`, or split it on
`\n` into paragraphs.

A `color` value is `#rrggbb`: lowercase hex, without alpha. A field nobody set has no value, not `#000000`, so give it your own fallback.

`date` holds `YYYY-MM-DD` (`'2026-12-18'`), a calendar day. `datetime` holds the time the editor typed, `YYYY-MM-DDTHH:mm`
(`'2026-12-18T19:30'`), with no time zone: "19:30" means 19:30 wherever it is read. A cleared one has no value, never `''`.
`new Date(value)` reads a `datetime` in the time zone of the code that runs it (a server's, usually UTC, or each visitor's browser's), so
one value can show different times, and a server render can disagree with the browser that hydrates it; it reads a `date` as midnight UTC,
so the day before shows west of UTC. To show either as the editor typed it, read it as UTC and format in UTC, in the `locale` your schema
component receives:

```ts
const formatDateTime = (value: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(`${value}Z`));
formatDateTime('2026-12-18T19:30', 'de'); // '18.12.2026, 19:30'

const formatDate = (value: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
formatDate('2026-12-18', 'en-US'); // 'Dec 18, 2026', in New York too
```

When you need the instant (a countdown, a calendar file, an online event's start), keep the place's time zone in a field of its own, such as
an `option` or a `text` holding `Europe/Berlin`, and combine the two with a zone-aware library (Temporal, Luxon, date-fns-tz).

A `boolean` switch nobody touched is off, and the editor stores `false` the next time the document is edited. A document not edited since
the field was added has no value at all, even with `required: true`, so read an absent `boolean` as `false` (`content.featured === true`).

### Rendering `markdown`

A `markdown` value is the markdown the editor wrote; render it with a markdown library. The editor's source mode accepts raw HTML, so
whoever can edit content can put `<script>` or `<img onerror>` into your page if the library passes HTML through. markdown-it escapes it by
default (`html: false`), and checks link URLs:

```ts
import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt(); // html: false, the default: raw HTML is shown as text

export const renderMarkdown = (value: string | undefined): string => (value ? markdown.render(value) : '');
```

To render the HTML editors write (`html: true`), or with a library that passes HTML through (`marked` does by default), sanitize the output
first, with DOMPurify for example. An image picked from the asset library is stored with its full address, your Localess origin included.
`@localess/richtext`'s `parseMarkdownToRichText` converts into rich text instead, which the framework packages' `LocalessRichText` renders.
It is safe without sanitizing: raw HTML stays as literal text, and an unsafe link or image renders as its text or `alt`. It converts tables,
images, line breaks and the `<u>` the editor writes for an underline, and the result can be stored in a `richtext` field too.

An `options` list holds its values in the enum's order, whatever order an editor picked them in.

`minValues` and `maxValues` limit how many entries a list has (`options`, `references`, `assets`, `schemas`). `required` means at least one;
`minValues` applies only once there is one, so set `required` too if an empty list is wrong. Leave a limit out for none. The editor shows "3
of 5" and adds no entry past the maximum. An entry whose document, file or schema was deleted does not count, and the minimum does not apply
while the field, or all it could be filled with, is deprecated. `minDate` and `maxDate` are fixed dates: there is no "today".

The editor checks all limits when a document is saved; the API checks nothing, and a document saved before a limit changed keeps what it
holds until its next save.

A reference cannot be limited to one schema, only to a folder with `path`: keep each schema's documents in their own folder, and check
`_schema` where you read the reference.

A reference infers `ContentReference` (`{ kind: 'reference', uri }`) whatever it points at: the type says nothing about the referenced
schema. The document it points to can be missing from the `references` a fetch with `resolveReference` returns, when it was deleted or is
not published: handle a missing entry: `findReference` (every framework package, and `@localess/model`) returns `undefined` for it. Type the
resolved document where you read it: with `@localess/react`, see `node_modules/@localess/react/docs/content-helpers.md`, "References"
([on GitHub](https://github.com/localess/localess-js/blob/main/packages/react/docs/content-helpers.md#references-findreferencereferences-reference)).

`ContentRichText`, `ContentLink`, `ContentReference` and `ContentAsset` are the shapes Localess stores for those fields; this package
re-exports them from `@localess/model`. Framework packages render them: `LocalessRichText` for rich text, `findLink` for links,
`resolveAsset` for assets.

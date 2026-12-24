# Asset URLs

An asset field holds `{ kind: 'asset', uri }`, an id, not a URL. The client builds the URL; nothing is fetched. Each method takes the field
value or the asset id itself (a UUID, not the file name).

| Method                             | Returns                                                                                                                     | Takes transform parameters |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `client.assetLink(asset, params?)` | `{origin}/api/cdn/v1/spaces/{spaceId}/assets/{uri}`: an image rendition                                                     | yes                        |
| `client.assetOriginalLink(asset)`  | `…/assets/{uri}/original`: the uploaded bytes; images, video, audio and PDF open in the browser, other files are downloaded | no                         |
| `client.assetDownloadLink(asset)`  | `…/assets/{uri}/download`: the uploaded bytes, served so the browser saves them                                             | no                         |

```typescript
const content = await client.getContentBySlug<Page>('home');

const hero = client.assetLink(content.data!.image, { w: 1200, f: 'webp' });
const thumb = client.assetLink(content.data!.image, { w: 200, h: 200, fit: 'inside' });
const pdf = client.assetDownloadLink(content.data!.brochure);
```

**`assetLink` does not return an uploaded photo as it is.** A still JPEG, PNG, WebP or AVIF is re-encoded at its format's default quality
even with no parameters; any other file (SVG, PDF, video, an animation without parameters) is served as uploaded. Use `assetOriginalLink`
for archival, print or further processing, and `assetDownloadLink` for a download button: it sends the file name, non-ASCII names included,
so the file saves under its real name.

Passing transform parameters to `assetOriginalLink` or `assetDownloadLink` is rejected by the API with a `400`.

An empty asset field gives `''`, never a URL ending in `/null`: one left out (`undefined`), and one stored with no `uri`, as Localess served
an empty field until it began to leave it out. To render nothing for it, check `uri`, not the field: `content.data?.image?.uri`.

> **Removed in v4.** `assetLink(asset, { download: true })` and `assetLink(asset, { f: 'original' })` are rejected by the API with a `400`.
> Use `assetDownloadLink` and `assetOriginalLink`. To resize without converting, leave `f` out: `{ w: 400 }`.

## Without a client: `localessAssets`

Asset URLs carry no token, so they need no client. Whoever has the URL can open the file, also one that only a draft uses: do not upload a
file that must stay private. `localessAssets({ origin, spaceId })` returns the same three methods, building the same URLs; the client's are
these. In a component, the framework packages have a shorter way: `resolveAsset()` in `@localess/react`, `@localess/vue`, `@localess/nuxt`
and `@localess/svelte`.

```typescript
import { localessAssets } from '@localess/client';

const assets = localessAssets({ origin: 'https://cms.example.com', spaceId: 'SPACE_ID' });
const hero = assets.assetLink(image, { w: 1200, f: 'webp' });
```

## Transform parameters: `AssetTransformParams`

| Param       | Type                                                      | What it does                                                                                                                                                              |
| ----------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `w`         | whole number, 1-8192                                      | Width in pixels. Alone, height follows the aspect ratio                                                                                                                   |
| `h`         | whole number, 1-8192                                      | Height in pixels. Alone, width follows the aspect ratio                                                                                                                   |
| `q`         | whole number, 1-100                                       | Output quality. Omitted, each encoder uses its default (JPEG and WebP 80, AVIF 50). On PNG it reduces the image to at most 256 colours: leave it out to keep PNG lossless |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'`                     | Output format. Nothing is converted without it                                                                                                                            |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'` | How `w` and `h` together are applied (below)                                                                                                                              |
| `thumbnail` | `boolean`                                                 | The first frame of an animated WebP or GIF, or a frame of a video (set `w` too)                                                                                           |

- A `w`, `h` or `q` that is not a whole number in range throws a `TypeError` when the URL is built, because the API would answer `400` and
  the CDN would cache that error for an hour. Guard values from content (`NaN`, `null`) before passing them.
- A size above the source's is not upscaled: the API redirects to the source size.
- SVG is served unchanged: `w`, `h` and `f` are ignored.
- An animated GIF or WebP larger than 12 megapixels, all frames together, is rejected with a `400` when it would be transformed. Use
  `thumbnail`, or no parameters.
- An unknown `f` or `fit` is rejected by the API with a `400`.

### `fit`

Applied only when both `w` and `h` are set; one dimension alone always keeps the aspect ratio. The SDK sends no default, so the API's,
`cover`, applies. A 200×100 source into `w: 50, h: 50`:

| `fit`             | Result                                             | 200×100 into 50×50   |
| ----------------- | -------------------------------------------------- | -------------------- |
| `cover` (default) | Fills the box, crops the overflow                  | 50×50, sides cropped |
| `contain`         | Fits inside the box, pads to the exact box         | 50×50, padded        |
| `inside`          | Shrinks to fit inside the box; no padding, no crop | 50×25                |
| `outside`         | Covers the box without cropping; may exceed it     | 100×50               |
| `fill`            | Stretches to the box; aspect ratio not kept        | 50×50, distorted     |

`inside` is usually what a thumbnail wants.

## Asset metadata

`resolveAsset: true` on a content fetch fills `content.assets` with `AssetMetadata` for each asset the document uses: `name`, `extension`,
`type` (MIME type), `alt`, `size` in bytes, `width` and `height` in pixels for images and video, `duration` in seconds for video and
animations. Use it for `alt` text, `width` and `height` attributes, or a file size next to a download link:

```typescript
import { findAsset } from '@localess/client';

const content = await client.getContentBySlug<Page>('home', { resolveAsset: true });
const image = content.data!.image;
const meta = findAsset(content.assets, image); // undefined when the asset is not in the map

const escapeAttr = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const html = `<img src="${escapeAttr(client.assetLink(image, { w: 800, f: 'webp' }))}" alt="${escapeAttr(meta?.alt ?? '')}"
  width="${meta?.width ?? ''}" height="${meta?.height ?? ''}">`;
```

`alt` and `name` are text an editor wrote: escape them when you build HTML as a string, or a `"` in one breaks out of the attribute. JSX and
templates do it for you.

## The query string alone: `buildAssetQueryString`

```typescript
import { buildAssetQueryString } from '@localess/client';

buildAssetQueryString({ w: 800, f: 'webp' }); // 'w=800&f=webp'
buildAssetQueryString(); // ''
```

Parameters come out in a fixed order (`w`, `h`, `q`, `f`, `fit`, `thumbnail`), so one set of parameters always gives one URL and one CDN
cache entry. It applies the same checks as `assetLink`.

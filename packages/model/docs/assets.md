# Assets

An `asset` field holds a `ContentAsset`, `{ kind: 'asset'; uri: string }`, where `uri` is the asset's id. The URL of the file is built by
your framework package's or the client's asset helper. Its metadata comes with a fetch that has `resolveAsset: true`, in the response's
`assets` map; read it with `findAsset` (`docs/helpers.md`).

## `AssetMetadata`

| Field               | Type     | Is                                                                                                            |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| `id`                | `string` | the asset's id                                                                                                |
| `name`              | `string` | the file name without its extension, such as `hero-image`                                                     |
| `extension`         | `string` | with the dot, such as `.jpg`                                                                                  |
| `type`              | `string` | the MIME type, such as `image/jpeg`                                                                           |
| `size`              | `number` | the file size in bytes                                                                                        |
| `alt?`              | `string` | the alternative text the editor wrote                                                                         |
| `width?`, `height?` | `number` | pixels, with EXIF orientation applied; present for images and videos whose dimensions were recorded at upload |
| `duration?`         | `number` | the playback length in whole seconds, for video and animated images                                           |

Set `width` and `height` on the `<img>` so the browser reserves the box before the image loads:

```tsx
const meta = findAsset(content.assets, data.image);
<img src={assetUrl} width={meta?.width} height={meta?.height} alt={meta?.alt ?? ''} />;
```

## `AssetTransformParams`

The image transforms an asset URL takes, as query parameters. The asset helpers of the client and the framework packages accept them; the
full rules are in their JSDoc.

| Parameter   | Is                                                                                                                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `w`, `h`    | the width and height in pixels, whole numbers from 1 to 8192. One alone keeps the aspect ratio. Above the source size the API redirects to the source size rather than upscaling. Round a computed value: each spelling is a separate cache entry |
| `q`         | the quality, a whole number from 1 to 100. Without it each format uses its own default (JPEG and WebP 80, AVIF 50). On PNG it reduces the image to at most 256 colours                                                                            |
| `f`         | `'webp' \| 'jpeg' \| 'png' \| 'avif'`: the output format. Nothing is converted without it. `avif` is reliably smaller; `webp` can be larger than the JPEG it replaces on grainy images                                                            |
| `fit`       | `'cover' \| 'contain' \| 'inside' \| 'outside' \| 'fill'`, applied only when both `w` and `h` are set. `cover` (the default) crops to the box; `inside` shrinks to fit without cropping, usually right for a thumbnail                            |
| `thumbnail` | `true`: the first frame of an animated image, or a frame of a video when `w` is set                                                                                                                                                               |

A still image is re-encoded even with no parameters, so the plain URL is a rendition, not the uploaded file. For the uploaded bytes, or a
download, use the client's original and download link helpers. The `download` parameter and `f: 'original'` were removed in 4.0.0.

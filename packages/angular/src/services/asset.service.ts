import { inject, Injectable } from '@angular/core';
import type { AssetTransformParams, ContentAsset } from '@localess/model';

import { LOCALESS_CONFIG } from '../localess.config';
import { localessAssets } from '../utils';

/** Builds asset URLs in the space of `provideLocaless()`. They carry no token, so it needs no `provideLocalessClient()`. */
@Injectable()
export class LocalessAssetService {
  private readonly assets = localessAssets(inject(LOCALESS_CONFIG));

  /**
   * Convert Asset to URL with optional image transform parameters; `''` for an empty field.
   * @param asset
   * @param params
   */
  link(asset: ContentAsset | string | undefined, params?: AssetTransformParams): string {
    return this.assets.assetLink(asset, params);
  }

  /**
   * URL for the stored bytes exactly as uploaded, served inline.
   *
   * `link()` does not return these: a still raster is re-encoded at its format's default quality
   * even with no parameters, so a bare asset URL is a rendition. Takes no transform parameters.
   * `''` for an empty field.
   * @param asset
   */
  originalLink(asset: ContentAsset | string | undefined): string {
    return this.assets.assetOriginalLink(asset);
  }

  /**
   * URL for the stored bytes, served as an attachment so the browser saves rather than
   * displays them. Replaces `link(asset, { download: true })`, removed in v4. `''` for an empty field.
   * @param asset
   */
  downloadLink(asset: ContentAsset | string | undefined): string {
    return this.assets.assetDownloadLink(asset);
  }
}

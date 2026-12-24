import { inject, Pipe, PipeTransform } from '@angular/core';
import type { AssetTransformParams, ContentAsset } from '@localess/model';

import { LocalessAssetService } from '../services/asset.service';

@Pipe({
  name: 'llAsset',
  standalone: true,
})
export class AssetPipe implements PipeTransform {
  private readonly assets = inject(LocalessAssetService);

  /**
   * Convert Asset to URL with optional image transform parameters; `''` for an empty field.
   * @param asset
   * @param params
   */
  transform(asset: ContentAsset | undefined, params?: AssetTransformParams): string {
    return this.assets.link(asset, params);
  }
}

import { Component, inject, input } from '@angular/core';
import type {
  AssetMetadata,
  Assets,
  AssetTransformParams,
  Content,
  ContentAsset,
  ContentData,
  ContentLink,
  ContentReference,
  Links,
  References,
} from '@localess/model';

import { LocalessAssetService } from '../services/asset.service';
import { findAsset, findLink, findReference } from '../utils';

/**
 * Schema base component
 * @since v0.5.1
 */
@Component({
  selector: 'll-schema-component',
  standalone: true,
  template: '',
  host: {
    '[attr.data-ll-id]': 'data()._id',
    '[attr.data-ll-schema]': 'data()._schema',
  },
})
export abstract class SchemaComponent<T extends ContentData = ContentData> {
  private readonly assetService = inject(LocalessAssetService);

  data = input.required<T>();
  links = input<Links>();
  references = input<References>();
  assets = input<Assets>();
  /**
   * The locale the content was fetched in, as the API resolved it (`Content.locale`): `ll-document` passes
   * `document.locale`. Pass it down to nested blocks with `links` (`[locale]="locale()"`), to format dates and numbers.
   */
  locale = input<string>();

  /** The URL of an `asset` field, with optional transform parameters; `''` for an empty field. */
  assetUrl(asset: ContentAsset | undefined, params?: AssetTransformParams): string {
    return this.assetService.link(asset, params);
  }

  /** The href of a `link` field, from the `links` input; `'#'` for an empty field. */
  findLink(link: ContentLink | undefined): string {
    return findLink(this.links(), link);
  }

  /** The document a `reference` field points to, from the `references` input; `undefined` when it is not there. */
  findReference<R extends ContentData = ContentData>(reference: ContentReference | undefined): Content<R> | undefined {
    return findReference<R>(this.references(), reference);
  }

  /** The metadata of the asset an `asset` field points to, from the `assets` input; `undefined` when it is not there. */
  findAsset(asset: ContentAsset | undefined): AssetMetadata | undefined {
    return findAsset(this.assets(), asset);
  }
}

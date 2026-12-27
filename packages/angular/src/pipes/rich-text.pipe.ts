import { inject, Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  type LocalessRichTextAssetLink,
  type LocalessRichTextAttributes,
  type LocalessRichTextInput,
  type LocalessRichTextRenderers,
  renderRichTextToHtml,
} from '@localess/richtext';

import { LocalessAssetService } from '../services/asset.service';

export { escapeAttr, escapeHtml, sanitizeUrl } from '@localess/richtext';

/**
 * Converts a Localess rich text field to sanitizer-trusted HTML, synchronously.
 * The HTML is generated and escaped by `@localess/richtext` (never sourced from
 * raw input), which justifies `bypassSecurityTrustHtml`. An image that shows an asset gets its address in the
 * space `provideLocaless()` set up, unless `assetLink` builds it.
 *
 * @example
 * ```html
 * <div [innerHTML]="data.body | llRichText"></div>
 * ```
 */
@Pipe({ name: 'llRichText', standalone: true })
export class LocalessRichTextPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly assets = inject(LocalessAssetService, { optional: true });

  transform(
    value: LocalessRichTextInput,
    renderers?: LocalessRichTextRenderers<string>,
    attributes?: LocalessRichTextAttributes,
    assetLink: LocalessRichTextAssetLink = asset => this.assets?.link(asset) ?? ''
  ): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(renderRichTextToHtml(value, { renderers, attributes, assetLink }));
  }
}

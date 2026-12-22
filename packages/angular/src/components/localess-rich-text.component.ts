import { ChangeDetectionStrategy, Component, computed, inject, input, type Type } from '@angular/core';
import {
  buildRichTextTree,
  type LocalessRichTextAssetLink,
  type LocalessRichTextAttributes,
  type LocalessRichTextInput,
} from '@localess/richtext';

import {
  RichTextAttributesDirective,
  RichTextComponentDirective,
  RichTextNodesDirective,
  RichTextTemplateDirective,
  RichTextTemplates,
} from '../directives/rich-text-nodes.directive';
import type { LocalessAngularRichTextComponents } from '../models';
import { LocalessAssetService } from '../services/asset.service';

const CHILDREN = '<ng-container [llRichTextNodes]="node.children" />';

/**
 * Renders a Localess rich text field into the host element.
 *
 * @example
 * ```html
 * <ll-rich-text [content]="data.body" />
 * ```
 *
 * @example A component for links
 * ```ts
 * @Component({
 *   selector: 'a[app-rich-link]',
 *   imports: [NgTemplateOutlet],
 *   host: { '[attr.href]': 'href()', class: 'link' },
 *   template: '<ng-container [ngTemplateOutlet]="children()" />',
 * })
 * export class RichLink {
 *   readonly href = input.required<string>();
 *   readonly children = input.required<TemplateRef<unknown>>();
 * }
 * // <ll-rich-text [content]="data.body" [components]="{ link: RichLink }" />
 * ```
 */
@Component({
  selector: 'll-rich-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RichTextAttributesDirective, RichTextComponentDirective, RichTextNodesDirective, RichTextTemplateDirective],
  providers: [RichTextTemplates],
  // prettier-ignore
  template: `
    <ng-template llRichTextTemplate="#text" let-node>{{ node.text }}</ng-template>
    <ng-template llRichTextTemplate="#component" let-node>
      <ng-template #children>${CHILDREN}</ng-template>
      <ng-container [llRichTextComponent]="node" [llRichTextChildren]="children" />
    </ng-template>
    <ng-template llRichTextTemplate="#unknown" let-node>${CHILDREN}</ng-template>
    <ng-template llRichTextTemplate="p" let-node><p [llRichTextAttributes]="node.attrs">${CHILDREN}</p></ng-template>
    <ng-template llRichTextTemplate="h1" let-node><h1 [llRichTextAttributes]="node.attrs">${CHILDREN}</h1></ng-template>
    <ng-template llRichTextTemplate="h2" let-node><h2 [llRichTextAttributes]="node.attrs">${CHILDREN}</h2></ng-template>
    <ng-template llRichTextTemplate="h3" let-node><h3 [llRichTextAttributes]="node.attrs">${CHILDREN}</h3></ng-template>
    <ng-template llRichTextTemplate="h4" let-node><h4 [llRichTextAttributes]="node.attrs">${CHILDREN}</h4></ng-template>
    <ng-template llRichTextTemplate="h5" let-node><h5 [llRichTextAttributes]="node.attrs">${CHILDREN}</h5></ng-template>
    <ng-template llRichTextTemplate="h6" let-node><h6 [llRichTextAttributes]="node.attrs">${CHILDREN}</h6></ng-template>
    <ng-template llRichTextTemplate="ul" let-node><ul [llRichTextAttributes]="node.attrs">${CHILDREN}</ul></ng-template>
    <ng-template llRichTextTemplate="ol" let-node><ol [llRichTextAttributes]="node.attrs">${CHILDREN}</ol></ng-template>
    <ng-template llRichTextTemplate="li" let-node><li [llRichTextAttributes]="node.attrs">${CHILDREN}</li></ng-template>
    <ng-template llRichTextTemplate="pre" let-node><pre [llRichTextAttributes]="node.attrs">${CHILDREN}</pre></ng-template>
    <ng-template llRichTextTemplate="code" let-node><code [llRichTextAttributes]="node.attrs">${CHILDREN}</code></ng-template>
    <ng-template llRichTextTemplate="blockquote" let-node><blockquote [llRichTextAttributes]="node.attrs">${CHILDREN}</blockquote></ng-template>
    <ng-template llRichTextTemplate="strong" let-node><strong [llRichTextAttributes]="node.attrs">${CHILDREN}</strong></ng-template>
    <ng-template llRichTextTemplate="em" let-node><em [llRichTextAttributes]="node.attrs">${CHILDREN}</em></ng-template>
    <ng-template llRichTextTemplate="s" let-node><s [llRichTextAttributes]="node.attrs">${CHILDREN}</s></ng-template>
    <ng-template llRichTextTemplate="u" let-node><u [llRichTextAttributes]="node.attrs">${CHILDREN}</u></ng-template>
    <ng-template llRichTextTemplate="a" let-node><a [llRichTextAttributes]="node.attrs">${CHILDREN}</a></ng-template>
    <ng-template llRichTextTemplate="hr" let-node><hr [llRichTextAttributes]="node.attrs" /></ng-template>
    <ng-template llRichTextTemplate="table" let-node><table [llRichTextAttributes]="node.attrs">${CHILDREN}</table></ng-template>
    <ng-template llRichTextTemplate="thead" let-node><thead [llRichTextAttributes]="node.attrs">${CHILDREN}</thead></ng-template>
    <ng-template llRichTextTemplate="tbody" let-node><tbody [llRichTextAttributes]="node.attrs">${CHILDREN}</tbody></ng-template>
    <ng-template llRichTextTemplate="tr" let-node><tr [llRichTextAttributes]="node.attrs">${CHILDREN}</tr></ng-template>
    <ng-template llRichTextTemplate="th" let-node><th [llRichTextAttributes]="node.attrs">${CHILDREN}</th></ng-template>
    <ng-template llRichTextTemplate="td" let-node><td [llRichTextAttributes]="node.attrs">${CHILDREN}</td></ng-template>
    <ng-template llRichTextTemplate="img" let-node><img [llRichTextAttributes]="node.attrs" /></ng-template>
    <ng-template llRichTextTemplate="br" let-node><br [llRichTextAttributes]="node.attrs" /></ng-template>
    <ng-container [llRichTextNodes]="tree()" />
  `,
})
export class LocalessRichText {
  private readonly assets = inject(LocalessAssetService, { optional: true });

  readonly content = input.required<LocalessRichTextInput>();
  /** Components that replace the default elements, per node and mark type. */
  readonly components = input<LocalessAngularRichTextComponents>();
  /** Attributes to add to the default elements, per node and mark type. */
  readonly attributes = input<LocalessRichTextAttributes>();
  /** Builds the `src` of the images that show an asset, by default their address in the space `provideLocaless()` set up. */
  readonly assetLink = input<LocalessRichTextAssetLink>();

  protected readonly tree = computed(() =>
    buildRichTextTree<Type<unknown>>(this.content(), {
      components: this.components(),
      attributes: this.attributes(),
      assetLink: this.assetLink() ?? (asset => this.assets?.link(asset) ?? ''),
    })
  );
}

import type { Type } from '@angular/core';
import type { LocalessRichTextComponentProps, RichTextTreeComponent, RichTextTreeNode } from '@localess/richtext';

type KnownComponents = { [K in keyof LocalessRichTextComponentProps]?: Type<unknown> };

/**
 * Override map: node/mark type → Angular component. Each input it declares under the name of a prop of its type
 * (`LocalessRichTextComponentProps[type]`) is set, and `children`, a `TemplateRef`, to its content. `h1` to `h6`
 * replace one heading level, before `heading`. A type the model does not have is allowed; its component gets the
 * stored attributes as `attrs`.
 */
export interface LocalessAngularRichTextComponents extends KnownComponents {
  [type: string]: Type<unknown> | undefined;
}

export type RichTextNode = RichTextTreeNode<Type<unknown>>;
export type RichTextComponentNode = RichTextTreeComponent<Type<unknown>>;

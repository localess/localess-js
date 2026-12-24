import type { LocalessRichTextAssetLink, LocalessRichTextInput } from '@localess/richtext';
import React from 'react';

import { type LocalessReactRichTextAttributes, type LocalessReactRichTextComponents, renderRichText } from '../richtext.js';

export interface LocalessRichTextProps {
  /** The rich text field value (`ContentRichText` / TipTap JSON). */
  content: LocalessRichTextInput;
  /** Optional React components that replace the default elements, per node/mark. */
  components?: LocalessReactRichTextComponents;
  /** Optional attributes for the default elements, per node/mark. */
  attributes?: LocalessReactRichTextAttributes;
  /** Optional builder of the `src` of the images that show an asset, by default their address in the space `defineLocaless` set up. */
  assetLink?: LocalessRichTextAssetLink;
}

/**
 * Renders a Localess rich text field.
 *
 * @example
 * ```tsx
 * <LocalessRichText content={data.body} />
 * ```
 */
export function LocalessRichText({ content, components, attributes, assetLink }: LocalessRichTextProps): React.ReactNode {
  return renderRichText(content, { components, attributes, assetLink });
}

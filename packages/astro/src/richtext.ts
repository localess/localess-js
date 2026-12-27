/**
 * Rich text for Astro, and the package's one runtime import of `@localess/richtext`. `LocalessRichText.astro`
 * renders the tree `buildRichTextTree` returns. `renderRichTextToHtml` returns an HTML string, for feeds and
 * endpoints; `renderLocalessRichTextToHtml` is its historical name, and `escapeHtml` / `escapeAttr` /
 * `sanitizeUrl` are for its string renderers.
 */
import type { LocalessRichTextComponentProps, RichTextTreeNode } from '@localess/richtext';

export {
  buildRichTextTree,
  escapeAttr,
  escapeHtml,
  type LocalessRichTextAssetLink,
  type LocalessRichTextAttributes,
  type LocalessRichTextHtmlOptions,
  type LocalessRichTextInput,
  type LocalessRichTextRenderers,
  renderRichTextToHtml as renderLocalessRichTextToHtml,
  renderRichTextToHtml,
  sanitizeUrl,
} from '@localess/richtext';

/** A component as an import gives it: the default export of an `.astro` file, or a UI framework's component. */
export type LocalessAstroRichTextComponent<TProps = any> = (props: TProps) => any;

export type LocalessAstroRichTextNode = RichTextTreeNode<LocalessAstroRichTextComponent>;

type KnownComponents = {
  [K in keyof LocalessRichTextComponentProps]?: LocalessAstroRichTextComponent<LocalessRichTextComponentProps[K]>;
};

/**
 * Override map: node/mark type → Astro component. Its props are `LocalessRichTextComponentProps[type]`, and its
 * children arrive in the default slot. `h1` to `h6` replace one heading level, before `heading`. A type the
 * model does not have is allowed; its component gets the stored attributes as `attrs`.
 *
 * @example
 * ```astro
 * ---
 * import LocalessRichText from '@localess/astro/LocalessRichText.astro';
 * import RichLink from './RichLink.astro';
 * ---
 * <LocalessRichText content={data.body} components={{ link: RichLink }} />
 * ```
 */
export interface LocalessAstroRichTextComponents extends KnownComponents {
  [type: string]: LocalessAstroRichTextComponent | undefined;
}

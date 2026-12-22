import type { LocalessRichTextComponentProps, LocalessRichTextMark } from '@localess/richtext';
import type { Component, Snippet } from 'svelte';
import type {
  HTMLAnchorAttributes,
  HTMLAttributes,
  HTMLImgAttributes,
  HTMLOlAttributes,
  HTMLTableAttributes,
  HTMLTdAttributes,
  HTMLThAttributes,
} from 'svelte/elements';

type Children<K> = K extends LocalessRichTextMark['type'] ? { children: Snippet } : { children?: Snippet };

/**
 * The props a custom component gets for each node and mark type. They are safe to spread onto an element.
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';
 *
 *   let { children, ...props }: LocalessSvelteRichTextComponentProps['link'] = $props();
 * </script>
 *
 * <a {...props} class="link">{@render children()}</a>
 * ```
 */
export type LocalessSvelteRichTextComponentProps = {
  [K in keyof LocalessRichTextComponentProps]: LocalessRichTextComponentProps[K] & Children<K>;
};

type KnownComponents = { [K in keyof LocalessSvelteRichTextComponentProps]?: Component<LocalessSvelteRichTextComponentProps[K]> };

/**
 * Override map: node/mark type → Svelte component. `h1` to `h6` replace one heading level, before `heading`.
 * A type the model does not have is allowed; its component gets the stored attributes as `attrs`.
 */
export interface LocalessSvelteRichTextComponents extends KnownComponents {
  [type: string]: Component<any> | undefined;
}

interface AttributesByType {
  link: HTMLAnchorAttributes;
  orderedList: HTMLOlAttributes;
  image: HTMLImgAttributes;
  table: HTMLTableAttributes;
  tableHeader: HTMLThAttributes;
  tableCell: HTMLTdAttributes;
}

type ElementAttributes<K> = K extends keyof AttributesByType ? AttributesByType[K] : HTMLAttributes<HTMLElement>;

type AttributeValues<K> = Omit<ElementAttributes<K>, 'children' | 'class'> & { class?: string | null };

/**
 * Attributes to add to the default element of each node and mark type: an object, or a function of the
 * props a component of that type gets. An event handler (`onclick`) is allowed. A `class` is added to the
 * editor's; any other value replaces it, and `null` or `undefined` leaves the attribute out. A `codeBlock`'s
 * go on its `<pre>`. A type with a component in `components` ignores them.
 *
 * @example
 * ```svelte
 * <LocalessRichText
 *   content={data.body}
 *   attributes={{ link: { class: 'link' }, heading: ({ level }) => ({ class: `title-${level}` }) }}
 * />
 * ```
 */
export type LocalessSvelteRichTextAttributes = {
  [K in Exclude<keyof LocalessRichTextComponentProps, 'text'>]?:
    AttributeValues<K> | ((props: LocalessRichTextComponentProps[K]) => AttributeValues<K>);
};

import { LocalessSchemaProps } from './localess-schema-props.js';

export type { LocalessClient, LocalessClientOptions } from '@localess/client';
export { LocalessApiError, LocalessNetworkError } from '@localess/client';

/**
 * A React component accepting {@link LocalessSchemaProps} for *some* schema-specific
 * `ContentData` subtype — which one varies per registry entry, so it can't be named here.
 *
 * Uses `any` for that subtype, not to opt out of type checking, but because TypeScript has no
 * way to express "a subtype of `ContentData`, just not statically which one" (an existential
 * type) other than `any`. Function/component prop types are checked contravariantly, so a
 * component declared as `LocalessSchemaProps<HeroSection>` (the documented per-schema
 * pattern) is never assignable to a registry slot typed with a concrete `ContentData` — only
 * `any` keeps every schema-specific component assignable here.
 *
 * Only used at the **registration** surface (`defineLocaless`'s `components`/`fallbackComponent`).
 * The registry's internal storage
 * and lookup (`getComponent`/`getFallbackComponent`) intentionally stay typed as the looser
 * `React.ElementType` — the render call sites pass a `ref` through, which only
 * `React.ElementType`'s broader union tolerates; narrowing it there reintroduces a "Property
 * 'ref' does not exist" error for plain (non-`forwardRef`) function components.
 */
export type AnyLocalessComponent = React.ComponentType<LocalessSchemaProps<any>>;

/**
 * Options of {@link defineLocaless}: the space, the components and Visual Editor sync. The token, the content version and the
 * cache belong to the client that fetches, `localessClient()`.
 */
export type LocalessOptions = {
  /** Address of your Localess instance, with protocol, such as `https://my-localess.web.app`. */
  origin: string;
  /** Localess space ID, from the space's settings. */
  spaceId: string;
  /**
   * Turns on the sync script's own messages, and prints the configuration in production too.
   *
   * @default false
   */
  debug?: boolean;
  /**
   * Map of schema keys to React components used by {@link LocalessComponent} and
   * {@link LocalessServerComponent} to render content blocks.
   *
   * Keys must match the `_schema` field of your Localess content objects: the schema id,
   * letters and digits starting with a letter (e.g. `'HeroSection'`).
   *
   * @example
   * ```ts
   * components: {
   *   Page: PageComponent,
   *   HeroSection: HeroSection,
   *   NavMenu: NavMenu,
   * }
   * ```
   */
  components?: Record<string, AnyLocalessComponent>;
  /**
   * What a block renders when its schema has no component in `components`, such as a schema added in Localess
   * after the app was built:
   *
   * - **a component**: that component, with the same props as a schema component (`data`, `links`, `references`,
   *   `assets` and `locale`);
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * The Vite plugin (`@localess/react/vite`) takes the path of the component's file instead of the component.
   */
  fallbackComponent?: AnyLocalessComponent | false;
  /**
   * When `true`, injects the Localess Visual Editor sync script (`sync-v1.js`) into
   * `<head>` so that `input` and `change` events from the editor reach the app.
   * Only takes effect when the page is running inside the Visual Editor iframe.
   * Set to `false` (or omit) in production builds to avoid loading the script.
   *
   * @default false
   */
  enableSync?: boolean;
};

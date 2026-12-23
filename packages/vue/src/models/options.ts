import type { Component } from 'vue';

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
   * The component that renders each schema, by the schema's id: the `_schema` field of a content block, letters and digits
   * starting with a letter, such as `HeroSection`.
   */
  components?: Record<string, Component>;
  /**
   * What a block renders when its schema has no component in `components`, such as a schema added in Localess
   * after the app was built:
   *
   * - **a component**: that component, with the same props as a schema component (`data`, `links`, `references`,
   *   `assets` and `locale`);
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * `@localess/nuxt` takes the path of the component's file instead of the component.
   */
  fallbackComponent?: Component | false;
  /**
   * When `true`, loads the Localess Visual Editor sync script in the browser, inside an iframe, so that edits reach the page as they
   * are typed. Set it only on the deployment editors use.
   *
   * @default false
   */
  enableSync?: boolean;
};

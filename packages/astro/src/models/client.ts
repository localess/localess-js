import type { LocalessClientOptions } from '@localess/client';

/**
 * Configuration for the `localess()` Astro integration.
 *
 * Extends {@link LocalessClientOptions} (origin, spaceId, token, version, debug, cacheTTL,
 * timeoutMs, retry, fetchInit) with Astro-specific settings for component mapping, fallback
 * rendering, and Visual Editor sync.
 *
 * `fetch` and `cache` are deliberately excluded. The client options are serialized with
 * `JSON.stringify` into the generated `virtual:localess-init` module: a function cannot survive that
 * at all, and an `ICache` arrives as `{}` with its methods gone, which would throw on first use.
 * Omitting them makes passing either a compile error rather than a runtime surprise.
 */
export type LocalessOptions = Omit<LocalessClientOptions, 'fetch' | 'cache'> & {
  /**
   * Folder, from the project root, whose `.astro` files are registered as schema components,
   * subfolders included, e.g. `"src/components/localess"`. A file serves the schema whose name
   * (`schemaTypeName`) its file name gives: `hero-banner.astro` and `HeroBanner.astro` both serve
   * `hero-banner` and `HeroBanner`. Framework components (React, Vue, …) are not read: wrap one in an
   * `.astro` file to give it a `client:*` directive.
   *
   * Unset, no folder is read: only {@link LocalessOptions.components} registers components.
   */
  componentsDir?: string;
  /**
   * Schema id to the path of its component, relative to `componentsDir`, or to the project root
   * without one (the `.astro` extension is optional). An entry always wins over a file found in
   * `componentsDir`, and a path that does not resolve fails the build.
   *
   * Paths, not imported components: these options are serialized with `JSON.stringify` into the
   * generated virtual module.
   *
   * @example
   * ```js
   * localess({ componentsDir: 'src/components/localess', components: { HeroSection: 'sections/Hero' } });
   * ```
   */
  components?: Record<string, string>;
  /**
   * What a block renders when its schema has no component, such as a schema added in Localess after the
   * site was built:
   *
   * - **a path**: that `.astro` file, with the same props as a schema component (`data`, `links`,
   *   `references`, `assets` and `locale`). Written as in {@link LocalessOptions.components}: relative to
   *   `componentsDir`, or to the project root without one, the extension optional. The build fails when it
   *   does not resolve;
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * The file is not registered for a schema, even inside `componentsDir`.
   *
   * @example
   * ```js
   * localess({ componentsDir: 'src/components/localess', fallbackComponent: 'Fallback' });
   * ```
   */
  fallbackComponent?: string | false;
  /**
   * Enables the default Visual Editor sync tier: on `save`/`publish`/`unpublish`, debounce (~500ms)
   * then reload the page. Unsaved `input`/`change` edits are not shown — use `livePreview` for that.
   * Under static output a reload only shows new content in `astro dev`; a production static build
   * keeps serving its prerendered HTML, so there this tier provides click-to-select only.
   * Ignored when `livePreview` is `true`.
   * @default false
   */
  enableSync?: boolean;
  /**
   * Enables the opt-in SSR live-preview tier: `save`/`publish`/`unpublish` reload the page;
   * `input`/`change` debounce (~500ms), POST the updated content to the current page, and
   * morphdom-patch the response into the live DOM instead of reloading. Requires Astro's
   * `output: 'server'` — the integration throws at config-setup time otherwise.
   * @default false
   */
  livePreview?: boolean;
};

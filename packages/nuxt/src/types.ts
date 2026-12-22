/**
 * Options for the `@localess/nuxt` module, set under the `localess` key in
 * `nuxt.config.ts`.
 *
 * The token is deliberately split across two options rather than one. Nuxt
 * feeds a single config object to both runtimes, so a single `token` would
 * have to be placed by guessing the rendering mode — and guessing wrong ships
 * a secret to the browser. See `docs/decisions/011-nuxt-module-depends-on-vue.md`.
 */
export interface ModuleOptions {
  /** Origin of the Localess instance, e.g. `https://my.localess.app`. */
  origin: string;
  /** Identifier of the space to read from. */
  spaceId: string;
  /**
   * **Public** token. Published content and translations only.
   *
   * Placed in `runtimeConfig.public.localess`, so it **is** part of the client
   * bundle and visible in the browser. Only ever put a token marked public in
   * Localess here. Omit it to disable client-side fetching entirely.
   */
  token?: string;
  /**
   * Lets a Preview token be `token` instead of failing the build, with a warning in the build
   * output and in the browser console. The token is then in every page: every visitor can read
   * it and use it to read every draft of the space. Set it only on a deployment that is not
   * public, such as one behind a login or a VPN.
   *
   * @default false
   */
  dangerouslyAllowPreviewTokenInBrowser?: boolean;
  /**
   * **Secret** token. Read by `useLocalessServerClient()` only.
   *
   * Placed in `runtimeConfig.localess`, which Nuxt never exposes to the client.
   * Required for draft/preview content, which a public token cannot read.
   */
  serverToken?: string;
  /**
   * Content version `useLocalessServerClient()` reads: leave empty for published content, or
   * `'draft'` for the latest draft, which needs a Preview token as `serverToken`. A call's own
   * `version` overrides it. Applies to the server client only: the browser client's Public
   * token cannot read drafts.
   */
  version?: 'draft';
  /**
   * Folder whose `.vue` files are registered as schema components, subfolders included: a Nuxt alias
   * (`~/components/localess`, where `~` is the app folder), a path from the project root, or an
   * absolute path. Files Nuxt ignores and Histoire stories (`*.story.vue`) are skipped.
   *
   * A file serves the schema whose name (`schemaTypeName`) its file name gives, without Nuxt's
   * `.client` and `.global` suffixes: `hero-banner.vue` and `HeroBanner.vue` both serve `hero-banner`
   * and `HeroBanner`. A `.client.vue` file renders on the client only; a `.server.vue` file is not
   * registered. The folder's files are left out of Nuxt's own component auto-imports.
   *
   * Unset, no folder is read: only {@link ModuleOptions.components} registers components.
   */
  componentsDir?: string;
  /**
   * Schema id to the path of its component, relative to `componentsDir`, or to the project root
   * without one. Suffix a path with `#ExportName` for a named export. An entry always wins over a
   * file found in `componentsDir`, and the build fails when a path does not exist.
   */
  components?: Record<string, string>;
  /**
   * What a block renders when its schema has no component, such as a schema added in Localess after the
   * site was built:
   *
   * - **a path**: the component in that file, with the same props as a schema component (`data`, `links`,
   *   `references`, `assets` and `locale`). Written as in {@link ModuleOptions.components}: relative to
   *   `componentsDir`, or to the project root without one, with `#ExportName` for a named export. The build
   *   fails when the file does not exist;
   * - **`false`**: nothing, and no warning is logged;
   * - **not set**: a message naming the schema, also logged as a warning.
   *
   * The file is not registered for a schema, even inside `componentsDir`.
   *
   * @example
   * ```ts
   * localess: { componentsDir: '~/components/localess', fallbackComponent: 'Fallback.vue' }
   * ```
   */
  fallbackComponent?: string | false;
  /**
   * Loads the Visual Editor sync script so edits in Localess Studio update the
   * running app. Only has an effect inside the Studio iframe.
   *
   * @default false
   */
  enableSync?: boolean;
  /**
   * Logs client requests and responses to the console.
   *
   * @default false
   */
  debug?: boolean;
  /**
   * Registers a **Localess** tab in Nuxt DevTools showing the resolved
   * configuration, which token kinds are set (never their values), and the
   * discovered component registry with the key each entry resolves as.
   *
   * Dev only — it is never registered in a production build.
   *
   * @default true
   */
  devtools?: boolean;
  /**
   * Cache TTL in seconds for the server client, or `false` to disable caching.
   * Applies to `useLocalessServerClient()` only.
   */
  cacheTTL?: number | false;
}

/** The subset of {@link ModuleOptions} written to `runtimeConfig.public.localess`. */
export interface PublicModuleOptions {
  origin: string;
  spaceId: string;
  token?: string;
  dangerouslyAllowPreviewTokenInBrowser: boolean;
  enableSync: boolean;
  debug: boolean;
}

/** The subset of {@link ModuleOptions} written to `runtimeConfig.localess`. */
export interface PrivateModuleOptions {
  serverToken?: string;
  version?: 'draft';
  cacheTTL?: number | false;
}

import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';

import { localessTokenProblem, logLocalessConfig } from '@localess/vue';
import {
  addComponent,
  addDevServerHandler,
  addImports,
  addPlugin,
  addTemplate,
  createResolver,
  defineNuxtModule,
  isIgnored,
  resolveAlias,
  updateTemplates,
  useLogger,
} from '@nuxt/kit';
import type { Nuxt } from '@nuxt/schema';
import { watch } from 'chokidar';
import { defineEventHandler } from 'h3';

import { buildDevtoolsPayload, renderDevtoolsPage } from './devtools';
import type { ComponentOverride } from './registry';
import { componentModeOf, formatCollisionWarning, formatServerFileWarning, resolveComponentRegistry } from './registry';
import type { ModuleOptions, PrivateModuleOptions, PublicModuleOptions } from './types';

export type { ModuleOptions, PrivateModuleOptions, PublicModuleOptions } from './types';

const COMPONENTS_TEMPLATE = 'localess-components.mjs';
const DEVTOOLS_ROUTE = '/__localess';

/** The part of Nitro's config this module sets: nitropack is Nuxt's dependency, not this package's. */
type NitroConfig = { alias?: Record<string, string>; externals?: { inline?: unknown[] } };

/** Composables and helpers re-exported from `@localess/vue` so Nuxt auto-imports them. */
const AUTO_IMPORTED_COMPOSABLES = [
  'findAsset',
  'findLink',
  'findReference',
  'resolveAsset',
  'resolveAssetOriginal',
  'resolveAssetDownload',
  'useLocalessSync',
  'useLocalessRichText',
  'useLocalessRichTextHtml',
  'renderRichText',
  'renderRichTextToHtml',
  'localessEditable',
  'localessEditableField',
];

/** Components re-exported from `@localess/vue` so Nuxt auto-registers them. */
const AUTO_REGISTERED_COMPONENTS = ['LocalessDocument', 'LocalessComponent', 'LocalessRichText'];

/**
 * Resolves `componentsDir` to an absolute path: Nuxt's aliases first (`~` and `@` for the app folder,
 * `~~` and `@@` for the project root), then a relative path from `rootDir`. Unset, it stays unset: no
 * folder is read.
 */
export function resolveComponentsDir(
  componentsDir: string | undefined,
  rootDir: string,
  alias: Record<string, string>
): string | undefined {
  if (!componentsDir) return undefined;
  return resolve(rootDir, resolveAlias(componentsDir, alias));
}

/**
 * Resolves a `components` or `fallbackComponent` path, `#ExportName` split off, against `baseDir`,
 * failing the build when the file does not exist, rather than leaving Vite to report an unresolved import.
 */
export function resolveComponentPath(option: string, rawPath: string, baseDir: string): { importPath: string; exportName?: string } {
  const [relativePath, exportName] = rawPath.split('#');
  const importPath = resolve(baseDir, relativePath);
  if (!existsSync(importPath)) {
    throw new Error(`[@localess/nuxt] ${option}: "${rawPath}" does not exist: no file at "${importPath}".`);
  }
  return { importPath, exportName: exportName || undefined };
}

function isWithin(dir: string, path: string): boolean {
  const rel = relative(dir, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

async function findVueFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => []);
  return entries.filter(entry => entry.isFile() && entry.name.endsWith('.vue')).map(entry => join(entry.parentPath ?? dir, entry.name));
}

/**
 * Rewrites a filesystem path into an ESM specifier.
 *
 * Backslashes are matched literally rather than via `path.sep`, which is the *host's*
 * separator: splitting a Windows path on `sep` is a no-op on Linux, so the backslashes
 * survived into `JSON.stringify` and got emitted as `"C:\\app\\..."` — a specifier no
 * bundler resolves. Real Linux paths never contain backslashes, so this only bit
 * Windows-path input, which is exactly what the unit tests feed on a Linux runner.
 */
function toModuleSpecifier(path: string): string {
  return path.replace(/\\/g, '/');
}

/**
 * Builds the registry module source: one static import per registered component, keyed by schema type
 * name. Which components are registered is `resolveComponentRegistry`'s decision: a `components` entry
 * always wins over a file with its name, and of two files with one name the first is kept. A
 * `.client.vue` component is wrapped with Nuxt's `createClientOnly`, as Nuxt's own loader does.
 *
 * The exported registry looks every key up through `schemaTypeName`, so `data._schema` finds its
 * component however the schema id is spelled, and `@localess/vue`'s `Object.hasOwn` probe still works.
 *
 * Static imports rather than `import.meta.glob` because the glob pattern the `@localess/vue/vite` plugin
 * emits is resolved relative to the Vite root, which differs between Nuxt's client and Nitro builds and
 * cannot express a Windows absolute path.
 */
export function generateComponentsTemplate(
  files: string[],
  overrides: ComponentOverride[],
  fallback?: { importPath: string; exportName?: string } | false
): string {
  const { components } = resolveComponentRegistry(files, overrides);
  const clientOnly = components.some(component => component.clientOnly) || (fallback && componentModeOf(fallback.importPath) === 'client');
  const lines: string[] = [`import { schemaTypeName } from '@localess/vue';`];
  if (clientOnly) lines.push(`import { createClientOnly } from '#app/components/client-only';`);

  const importOf = (local: string, importPath: string, exportName?: string) => {
    const specifier = JSON.stringify(toModuleSpecifier(importPath));
    return exportName ? `import { ${exportName} as ${local} } from ${specifier};` : `import ${local} from ${specifier};`;
  };
  const valueOf = (local: string, importPath: string) => (componentModeOf(importPath) === 'client' ? `createClientOnly(${local})` : local);

  const entries = components.map((component, index) => {
    const local = `__component_${index}__`;
    lines.push(importOf(local, component.importPath, component.exportName));
    return `  [${JSON.stringify(component.name)}, ${valueOf(local, component.importPath)}],`;
  });

  let fallbackValue = fallback === false ? 'false' : 'undefined';
  if (fallback) {
    lines.push(importOf('__fallback_component__', fallback.importPath, fallback.exportName));
    fallbackValue = valueOf('__fallback_component__', fallback.importPath);
  }

  return [
    ...lines,
    '',
    'const __registry__ = new Map([',
    ...entries,
    ']);',
    "const __lookup__ = key => (typeof key === 'string' ? schemaTypeName(key) : undefined);",
    'const localessComponents = new Proxy({}, {',
    '  get: (_target, key) => __registry__.get(__lookup__(key)),',
    '  has: (_target, key) => __registry__.has(__lookup__(key)),',
    '  ownKeys: () => Array.from(__registry__.keys()),',
    '  getOwnPropertyDescriptor: (_target, key) => {',
    '    const name = __lookup__(key);',
    '    return __registry__.has(name) ? { value: __registry__.get(name), enumerable: true, configurable: true, writable: false } : undefined;',
    '  },',
    '});',
    `const localessFallbackComponent = ${fallbackValue};`,
    '',
    'export { localessComponents, localessFallbackComponent };',
    '',
  ].join('\n');
}

/**
 * Regenerates the registry when a `.vue` file is added to `componentsDir` or removed from it. Nuxt's own
 * `builder:watch` hook reports the `app`, `server` and `shared` folders only, while `componentsDir` may be anywhere.
 */
function watchComponentsDir(componentsDir: string, nuxt: Nuxt): void {
  const regenerate = async (path: string) => {
    if (path.endsWith('.vue')) await updateTemplates({ filter: template => template.filename === COMPONENTS_TEMPLATE });
  };
  const watcher = watch(componentsDir, {
    ...nuxt.options.watchers.chokidar,
    ignoreInitial: true,
    ignored: [path => isIgnored(path, undefined, nuxt), /[\\/]node_modules[\\/]/],
  });
  watcher.on('add', regenerate);
  watcher.on('unlink', regenerate);
  watcher.on('error', error =>
    useLogger().warn(`[@localess/nuxt] Cannot watch componentsDir, so restart after adding or removing a component: ${error}`)
  );
  nuxt.hook('close', () => watcher.close());
}

/**
 * Fails on a configuration that cannot work. Not called for `nuxt prepare`, which only writes types: projects run it
 * as their `postinstall` script, where a fresh clone or a CI job may not have its environment variables yet.
 */
function assertConfigured(options: ModuleOptions): void {
  if (!options.origin || !options.spaceId) {
    throw new Error('[@localess/nuxt] `origin` and `spaceId` are required. Set them under the `localess` key in nuxt.config.ts.');
  }
  if (options.token) {
    const problem = localessTokenProblem(options.token, { version: options.version });
    if (problem) throw new Error(`[@localess/nuxt] \`token\`: ${problem}`);
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@localess/nuxt',
    configKey: 'localess',
    compatibility: { nuxt: '>=4.0.0' },
  },
  defaults: {
    origin: '',
    spaceId: '',
    components: {},
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);

    const { runtimeConfig } = nuxt.options;
    const ownPublic = (runtimeConfig.public.localess ?? {}) as Partial<PublicModuleOptions>;
    const ownPrivate = (runtimeConfig.localess ?? {}) as PrivateModuleOptions;
    const config: ModuleOptions = {
      ...options,
      enableSync: options.enableSync ?? ownPublic.enableSync,
      debug: options.debug ?? ownPublic.debug,
      token: options.token || ownPrivate.token,
      version: options.version || ownPrivate.version,
      cacheTTL: options.cacheTTL ?? ownPrivate.cacheTTL,
    };

    if (!nuxt.options._prepare) assertConfigured(config);

    const publicOptions: PublicModuleOptions = {
      ...ownPublic,
      origin: config.origin,
      spaceId: config.spaceId,
      enableSync: config.enableSync ?? false,
      debug: config.debug ?? false,
    };
    const privateOptions: PrivateModuleOptions = {
      ...ownPrivate,
      token: config.token,
      version: config.version,
      cacheTTL: config.cacheTTL,
    };

    runtimeConfig.public.localess = publicOptions;
    runtimeConfig.localess = privateOptions;

    nuxt.options.build.transpile.push(resolver.resolve('./runtime'), '@localess/vue');
    nuxt.options.vite.optimizeDeps ||= {};
    nuxt.options.vite.optimizeDeps.include ||= [];
    nuxt.options.vite.optimizeDeps.include.push('@localess/vue');

    const componentsDir = resolveComponentsDir(options.componentsDir, nuxt.options.rootDir, nuxt.options.alias);
    const baseDir = componentsDir ?? nuxt.options.rootDir;
    const fallback = options.fallbackComponent
      ? resolveComponentPath('fallbackComponent', options.fallbackComponent, baseDir)
      : options.fallbackComponent === false
        ? false
        : undefined;
    const overrides: ComponentOverride[] = Object.entries(options.components ?? {}).map(([key, rawPath]) => ({
      key,
      ...resolveComponentPath(`components.${key}`, rawPath, baseDir),
    }));
    const findComponentFiles = async () =>
      componentsDir
        ? (await findVueFiles(componentsDir))
            .filter(
              file => !(fallback && file === fallback.importPath) && !file.endsWith('.story.vue') && !isIgnored(file, undefined, nuxt)
            )
            .sort()
        : [];
    const shortPath = (source: string) => (source.startsWith('components.') || !componentsDir ? source : relative(componentsDir, source));

    addTemplate({
      filename: COMPONENTS_TEMPLATE,
      write: true,
      getContents: async () => {
        const files = await findComponentFiles();
        const { collisions, serverFiles } = resolveComponentRegistry(files, overrides);
        if (collisions.length > 0) console.warn(formatCollisionWarning(collisions, shortPath));
        if (serverFiles.length > 0) console.warn(formatServerFileWarning(serverFiles, shortPath));
        return generateComponentsTemplate(files, overrides, fallback);
      },
    });

    nuxt.hook('build:before', async () => {
      if (nuxt.options._prepare || process.env.VITEST) return;
      const files = await findComponentFiles();
      const { serverFiles } = resolveComponentRegistry(files, overrides);
      logLocalessConfig(
        {
          ...config,
          sdk: '@localess/nuxt',
          unsetToken: nuxt.options.dev ? undefined : 'not set at build time: `NUXT_LOCALESS_TOKEN` sets it at run time',
          components: {
            registered: overrides.length,
            ...(componentsDir && {
              dir: options.componentsDir,
              files: existsSync(componentsDir) ? files.length - serverFiles.length : undefined,
            }),
          },
        },
        message => useLogger().log(message)
      );
    });

    if (componentsDir) {
      nuxt.hook('components:extend', components => {
        for (let index = components.length - 1; index >= 0; index--) {
          if (isWithin(componentsDir, components[index].filePath)) components.splice(index, 1);
        }
      });
      if (nuxt.options.dev && !nuxt.options._prepare) watchComponentsDir(componentsDir, nuxt);
    }

    addPlugin(resolver.resolve('./runtime/plugin'));

    for (const name of AUTO_IMPORTED_COMPOSABLES) {
      addImports({ name, as: name, from: '@localess/vue' });
    }
    for (const name of AUTO_REGISTERED_COMPONENTS) {
      addComponent({ name, export: name, filePath: '@localess/vue' });
    }

    // `@localess/vue` is transpiled, so Nitro bundles it. Its `@localess/*` dependencies are bundled with it: left
    // external, each function `@localess/vue` re-exports and the server does not call is a warning in every build.
    //
    // The alias has to be registered in both graphs: `nuxt.options.alias` covers
    // the app build, the `nitro:config` hook covers the server build. Nitro's
    // hooks are not in `NuxtHooks` unless nitropack's augmentation is loaded,
    // hence the narrowed cast rather than a bare `any`.
    const serverPath = resolver.resolve('./runtime/server/index');
    // Neither `nitro:config` nor `devtools:customTabs` is in `NuxtHooks` unless
    // nitropack's / devtools' augmentation is loaded, hence the narrowed casts.
    const nitroHook = nuxt.hook as (name: string, callback: (config: NitroConfig) => void) => void;
    const devtoolsHook = nuxt.hook as (name: string, callback: (tabs: unknown[]) => void) => void;

    nuxt.options.alias['#localess/server'] = serverPath;
    nitroHook('nitro:config', nitroConfig => {
      nitroConfig.alias ||= {};
      nitroConfig.alias['#localess/server'] = serverPath;
      nitroConfig.externals ||= {};
      nitroConfig.externals.inline = [...(nitroConfig.externals.inline ?? []), '@localess/'];
    });

    if (nuxt.options.dev && options.devtools !== false) {
      // Re-scanned per request rather than captured once, so the panel reflects
      // components added or removed while the dev server is running.
      addDevServerHandler({
        route: DEVTOOLS_ROUTE,
        handler: defineEventHandler(async () =>
          renderDevtoolsPage(
            buildDevtoolsPayload({
              origin: options.origin,
              spaceId: options.spaceId,
              token: config.token,
              componentsDir,
              files: await findComponentFiles(),
              overrides: options.components ?? {},
            })
          )
        ),
      });

      devtoolsHook('devtools:customTabs', (tabs: unknown[]) => {
        tabs.push({
          name: 'localess',
          title: 'Localess',
          icon: 'carbon:document-multiple-01',
          view: { type: 'iframe', src: DEVTOOLS_ROUTE },
        });
      });
    }
  },
});

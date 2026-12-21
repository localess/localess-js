import type { Plugin } from 'vite';

import { normalizeAstroExtension } from '../utils/normalize-astro-extension.js';
import { normalizePath } from '../utils/normalize-path.js';

const VIRTUAL_MODULE_ID = 'virtual:import-localess-components';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const BUILT_IN_FALLBACK_COMPONENT = '@localess/astro/FallbackComponent.astro';
const COLLISION_HEADER = '[@localess/astro] Two components resolve to one schema name, so only the first is registered:';
const COLLISION_FOOTER = '\nRename or remove the ignored one: a schema has one component.';

/** A `components` entry, its path resolved. */
export interface ManualComponentRegistration {
  key: string;
  importPath: string;
}

/** What `vitePluginImportLocalessComponents` reads from the integration's options. */
export interface ComponentsPluginOptions {
  componentsDir?: string;
  components?: Record<string, string>;
  fallbackComponent?: boolean | string;
}

/** The `import.meta.glob` pattern for `componentsDir`: every `.astro` file, subfolders included. */
export function componentsGlob(componentsDir: string): string {
  return `${normalizePath(componentsDir)}/**/*.astro`;
}

/**
 * Resolves a `components` or `fallbackComponent` path against `componentsDir`, or the project root
 * without one. The `.astro` extension is optional.
 */
export function componentPath(componentsDir: string | undefined, rawPath: string): string {
  const base = componentsDir ? normalizePath(componentsDir) : '';
  return normalizeAstroExtension(`${base}${normalizePath(rawPath)}`);
}

/**
 * Generates the virtual module source: the `components` entries, then every `.astro` file in
 * `componentsDir`, registered under the name `schemaTypeName` gives the schema id or the file name,
 * and the fallback component, exported apart so no schema id can reach it: `excludedFiles` (the
 * fallback's own path, when it is in the folder) are not registered.
 *
 * A `components` entry always wins: a file whose name it holds is skipped, silently. Of two files
 * with one name (`blocks/Hero.astro` and `sections/hero.astro`) the first in path order is kept, and
 * a warning names both.
 *
 * Each value is a loader, `async () => Component`, and a statically imported component is read
 * through a getter: Vite's bundling of many cross-referencing components can otherwise throw "cannot
 * access X before initialization". The exported registry looks a key up through `schemaTypeName`
 * too, so `data._schema` finds its component however the schema id is spelled.
 */
export function generateComponentsModuleCode(
  componentsDir: string | undefined,
  manualRegistrations: ManualComponentRegistration[],
  fallbackImportPath?: string,
  excludedFiles: string[] = []
): string {
  const imports = [
    `import { schemaTypeName } from '@localess/astro';`,
    ...manualRegistrations.map(
      (registration, index) => `import __manual_component_${index}__ from ${JSON.stringify(registration.importPath)};`
    ),
  ];
  if (fallbackImportPath) imports.push(`import __fallback_component__ from ${JSON.stringify(fallbackImportPath)};`);

  const manualCalls = manualRegistrations.map(
    (registration, index) =>
      `__registerManual__(${JSON.stringify(registration.key)}, { get default() { return __manual_component_${index}__; } }, ${JSON.stringify(`components.${registration.key}`)});`
  );
  const modules = componentsDir ? `import.meta.glob(${JSON.stringify(componentsGlob(componentsDir))}, { eager: true })` : '{}';
  const fallback = fallbackImportPath ? 'async () => __fallback_component__' : 'undefined';

  return `
    ${imports.join('\n    ')}

    const __modules__ = ${modules};

    const __registry__ = new Map();
    const __sources__ = new Map();
    const __collisions__ = [];
    const __loader__ = module => async () => module.default;
    const __registerManual__ = (key, module, source) => {
      const name = schemaTypeName(key);
      if (__sources__.has(name)) {
        __collisions__.push([name, __sources__.get(name), source]);
        return;
      }
      __registry__.set(name, __loader__(module));
      __sources__.set(name, source);
    };
    ${manualCalls.join('\n    ')}
    const __manualNames__ = new Set(__registry__.keys());
    const __excluded__ = new Set(${JSON.stringify(excludedFiles)});

    for (const filePath of Object.keys(__modules__).sort()) {
      if (__excluded__.has(filePath)) continue;
      const name = schemaTypeName((filePath.split('/').pop() || '').replace(/\\.astro$/, ''));
      if (!name || __manualNames__.has(name)) continue;
      if (__sources__.has(name)) {
        __collisions__.push([name, __sources__.get(name), filePath]);
        continue;
      }
      __registry__.set(name, __loader__(__modules__[filePath]));
      __sources__.set(name, filePath);
    }

    if (__collisions__.length > 0) {
      console.warn(${JSON.stringify(COLLISION_HEADER)} + __collisions__.map(([name, kept, ignored]) => \`\\n  "\${name}": \${kept} is used, \${ignored} is ignored\`).join('') + ${JSON.stringify(COLLISION_FOOTER)});
    }

    const __lookup__ = key => (typeof key === 'string' ? schemaTypeName(key) : undefined);
    const localessComponents = new Proxy({}, {
      get: (_target, key) => __registry__.get(__lookup__(key)),
      has: (_target, key) => __registry__.has(__lookup__(key)),
      ownKeys: () => Array.from(__registry__.keys()),
      getOwnPropertyDescriptor: (_target, key) => {
        const name = __lookup__(key);
        return __registry__.has(name) ? { value: __registry__.get(name), enumerable: true, configurable: true, writable: false } : undefined;
      },
    });
    const localessFallbackComponent = ${fallback};

    export { localessComponents, localessFallbackComponent };
  `.trim();
}

/**
 * Vite plugin exposing `virtual:import-localess-components`: the `components` entries, the `.astro`
 * files of `componentsDir` when it is set, and the fallback component. `fallbackComponent: true` is
 * the package's `FallbackComponent.astro`; a path, like a `components` path, is your own. A path
 * that does not resolve fails the build.
 */
export function vitePluginImportLocalessComponents(options: ComponentsPluginOptions = {}): Plugin {
  const { componentsDir, components = {}, fallbackComponent } = options;
  return {
    name: 'vite-plugin-import-localess-components',

    async resolveId(id: string) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
    },

    async load(id: string) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) {
        return;
      }

      const resolvePath = async (option: string, path: string) => {
        const resolved = await this.resolve(path);
        if (!resolved) {
          throw new Error(`[@localess/astro] ${option}: "${path}" does not exist.`);
        }
        return resolved.id;
      };

      const manualRegistrations: ManualComponentRegistration[] = [];
      for (const [key, rawPath] of Object.entries(components)) {
        manualRegistrations.push({ key, importPath: await resolvePath(`components.${key}`, componentPath(componentsDir, rawPath)) });
      }

      let fallbackImportPath: string | undefined;
      const excludedFiles: string[] = [];
      if (fallbackComponent === true) fallbackImportPath = BUILT_IN_FALLBACK_COMPONENT;
      else if (typeof fallbackComponent === 'string' && fallbackComponent) {
        const path = componentPath(componentsDir, fallbackComponent);
        fallbackImportPath = await resolvePath('fallbackComponent', path);
        excludedFiles.push(path);
      }

      return {
        code: generateComponentsModuleCode(componentsDir, manualRegistrations, fallbackImportPath, excludedFiles),
        moduleType: 'js',
      };
    },
  };
}

export { VIRTUAL_MODULE_ID as VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID };

import type { Plugin } from 'vite';

import { normalizePath } from './utils/normalize-path.js';

const COLLISION_HEADER = '[@localess/react] Two components resolve to one schema name, so only the first is registered:';
const COLLISION_FOOTER = '\nRename or remove the ignored one: a schema has one component.';
const EXCLUDED_FILES = ['**/*.test.*', '**/*.spec.*', '**/*.stories.*'];

export const VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID = 'virtual:localess-components';
const RESOLVED_VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID = `\0${VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID}`;

export interface ComponentImport {
  importPath: string;
  exportName?: string;
}

export interface ManualComponentRegistration extends ComponentImport {
  key: string;
}

export interface ComponentsPluginOptions {
  componentsDir?: string;
  components?: Record<string, string>;
  fallbackComponent?: string | false;
}

/**
 * The `import.meta.glob` patterns for `componentsDir`: every `.tsx`/`.jsx` file, subfolders included, without tests
 * and stories.
 */
export function componentsGlob(componentsDir: string): string[] {
  const dir = normalizePath(componentsDir);
  return [`${dir}/**/*.{tsx,jsx}`, ...EXCLUDED_FILES.map(pattern => `!${dir}/${pattern}`)];
}

/**
 * Resolves a `components` or `fallbackComponent` path, `#ExportName` split off, against `componentsDir`, or against
 * the project root when there is none.
 */
export function componentPath(componentsDir: string | undefined, rawPath: string): ComponentImport {
  const [relativePath, exportName] = rawPath.split('#');
  const base = componentsDir ? normalizePath(componentsDir) : '';
  return { importPath: `${base}${normalizePath(relativePath)}`, exportName: exportName || undefined };
}

/**
 * The key `import.meta.glob` gives a file: its path from the Vite root, with a leading `/`; `undefined` outside the
 * root. Vite gives both the root and resolved ids with `/` separators, on Windows too.
 */
export function globKeyOf(root: string, file: string): string | undefined {
  const base = root.replace(/\/+$/, '');
  return file.startsWith(`${base}/`) ? file.slice(base.length) : undefined;
}

function importStatement(component: ComponentImport, local: string): string {
  const specifier = JSON.stringify(component.importPath);
  return component.exportName ? `import { ${component.exportName} as ${local} } from ${specifier};` : `import ${local} from ${specifier};`;
}

/**
 * Generates the virtual module source: the `components` entries, then every file `componentsGlob` finds, registered
 * under the name `schemaTypeName` gives the schema id or the file name, and the fallback component.
 *
 * A `components` entry always wins: a file whose name it holds is skipped, silently. Of two files with one name
 * (`blocks/Hero.tsx` and `sections/Hero.tsx`, or `HeroBanner.tsx` and `hero-banner.tsx`) the first in path order is
 * kept, and a warning names both. A file is registered with its default export, else its export named after the
 * schema (`hero-banner.tsx` → `HeroBanner`); a file with neither fails when the module loads.
 *
 * The exported registry looks a key up through `schemaTypeName` too, so `data._schema` finds its component however
 * the schema id is spelled. The fallback is exported apart, so no schema id can reach it: `excludedFiles` (its own
 * path, as `import.meta.glob` keys it, when it is in the folder) are not registered.
 */
export function generateComponentsModuleCode(
  componentsDir: string | undefined,
  manualRegistrations: ManualComponentRegistration[],
  fallback?: ComponentImport | false,
  excludedFiles: string[] = []
): string {
  const imports = [
    `import { schemaTypeName } from '@localess/react';`,
    ...manualRegistrations.map((registration, index) => importStatement(registration, `__manual_component_${index}__`)),
    ...(fallback ? [importStatement(fallback, '__fallback_component__')] : []),
  ];
  const manualCalls = manualRegistrations.map(
    (registration, index) =>
      `__registerManual__(${JSON.stringify(registration.key)}, __manual_component_${index}__, ${JSON.stringify(`components.${registration.key}`)});`
  );
  const modules = componentsDir ? `import.meta.glob(${JSON.stringify(componentsGlob(componentsDir))}, { eager: true })` : '{}';

  return `
    ${imports.join('\n    ')}

    const __modules__ = ${modules};

    const __registry__ = new Map();
    const __sources__ = new Map();
    const __collisions__ = [];
    const __registerManual__ = (key, component, source) => {
      const name = schemaTypeName(key);
      if (__sources__.has(name)) {
        __collisions__.push([name, __sources__.get(name), source]);
        return;
      }
      __registry__.set(name, component);
      __sources__.set(name, source);
    };
    ${manualCalls.join('\n    ')}
    const __manualNames__ = new Set(__registry__.keys());
    const __excluded__ = new Set(${JSON.stringify(excludedFiles)});

    for (const filePath of Object.keys(__modules__).sort()) {
      if (__excluded__.has(filePath)) continue;
      const name = schemaTypeName((filePath.split('/').pop() || '').replace(/\\.[^/.]+$/, ''));
      if (!name || __manualNames__.has(name)) continue;
      if (__sources__.has(name)) {
        __collisions__.push([name, __sources__.get(name), filePath]);
        continue;
      }
      const mod = __modules__[filePath];
      const component = mod.default ?? mod[name];
      if (component === undefined) {
        throw new Error(\`[@localess/react/vite] \${filePath} exports no component: export it as the default export, or as "\${name}".\`);
      }
      __registry__.set(name, component);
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
    const localessFallbackComponent = ${fallback ? '__fallback_component__' : fallback === false ? 'false' : 'undefined'};

    export { localessComponents, localessFallbackComponent };
  `.trim();
}

/**
 * Vite plugin exposing `virtual:localess-components`: the `components` entries, the components found in
 * `componentsDir` when it is set, and the fallback component. Paths are relative to `componentsDir`, or to the
 * project root without one, with `#ExportName` for a named export; one that does not resolve fails the build.
 */
export function vitePluginLocalessComponents(options: ComponentsPluginOptions = {}): Plugin {
  const { componentsDir, components = {}, fallbackComponent } = options;
  let root = process.cwd();
  return {
    name: 'vite-plugin-localess-components',
    configResolved(config) {
      root = config.root;
    },
    async resolveId(id: string) {
      if (id === VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID) {
        return RESOLVED_VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID;
      }
    },
    async load(id: string) {
      if (id !== RESOLVED_VIRTUAL_LOCALESS_COMPONENTS_MODULE_ID) {
        return;
      }

      const resolveComponent = async (option: string, rawPath: string): Promise<ComponentImport> => {
        const component = componentPath(componentsDir, rawPath);
        const resolved = await this.resolve(component.importPath);
        if (!resolved) {
          throw new Error(`[@localess/react/vite] ${option}: "${component.importPath}" does not exist.`);
        }
        return { importPath: resolved.id, exportName: component.exportName };
      };

      const manualRegistrations: ManualComponentRegistration[] = [];
      for (const [key, rawPath] of Object.entries(components)) {
        manualRegistrations.push({ key, ...(await resolveComponent(`components.${key}`, rawPath)) });
      }
      const fallback = fallbackComponent
        ? await resolveComponent('fallbackComponent', fallbackComponent)
        : fallbackComponent === false
          ? false
          : undefined;
      const excludedFiles = fallback ? [globKeyOf(root, fallback.importPath)].filter(key => key !== undefined) : [];

      return { code: generateComponentsModuleCode(componentsDir, manualRegistrations, fallback, excludedFiles), moduleType: 'js' };
    },
  };
}

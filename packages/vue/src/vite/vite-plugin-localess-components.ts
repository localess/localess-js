import type { Plugin } from 'vite';

const VIRTUAL_MODULE_ID = 'virtual:localess-vue-components';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const COLLISION_HEADER = '[@localess/vue] Two components resolve to one schema name, so only the first is registered:';
const COLLISION_FOOTER = '\nRename or remove the ignored one: a schema has one component.';
const EXCLUDED_FILES = ['**/*.story.vue'];

export interface ManualComponentRegistration {
  key: string;
  importPath: string;
  exportName?: string;
}

export interface ComponentsPluginOptions {
  componentsDir?: string;
  components?: Record<string, string>;
}

function normalizePath(p: string): string {
  return `/${p
    .trim()
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/\/{2,}/g, '/')}`;
}

/** The `import.meta.glob` patterns for `componentsDir`: every `.vue` file, subfolders included, without Histoire stories. */
export function componentsGlob(componentsDir: string): string[] {
  const dir = normalizePath(componentsDir);
  return [`${dir}/**/*.vue`, ...EXCLUDED_FILES.map(pattern => `!${dir}/${pattern}`)];
}

/** Resolves a `components` path, `#ExportName` split off, against `componentsDir`, or the project root without one. */
export function componentPath(componentsDir: string | undefined, rawPath: string): Omit<ManualComponentRegistration, 'key'> {
  const [relativePath, exportName] = rawPath.split('#');
  const base = componentsDir ? normalizePath(componentsDir) : '';
  return { importPath: `${base}${normalizePath(relativePath)}`, exportName: exportName || undefined };
}

/**
 * Generates the virtual module source: the `components` entries, then every file `componentsGlob` finds, registered
 * under the name `schemaTypeName` gives the schema id or the file name, with the file's default export.
 *
 * A `components` entry always wins: a file whose name it holds is skipped, silently. Of two files with one name
 * (`blocks/Hero.vue` and `sections/Hero.vue`, or `HeroBanner.vue` and `hero-banner.vue`) the first in path order is
 * kept, and a warning names both.
 *
 * The exported registry looks a key up through `schemaTypeName` too, so `data._schema` finds its component however
 * the schema id is spelled, and `getComponent` stays a plain `Object.hasOwn` lookup.
 */
export function generateComponentsModuleCode(
  componentsDir: string | undefined,
  manualRegistrations: ManualComponentRegistration[]
): string {
  const imports = [
    `import { schemaTypeName } from '@localess/vue';`,
    ...manualRegistrations.map((registration, index) => {
      const specifier = JSON.stringify(registration.importPath);
      return registration.exportName
        ? `import { ${registration.exportName} as __manual_component_${index}__ } from ${specifier};`
        : `import __manual_component_${index}__ from ${specifier};`;
    }),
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

    for (const filePath of Object.keys(__modules__).sort()) {
      const name = schemaTypeName((filePath.split('/').pop() || '').replace(/\\.[^/.]+$/, ''));
      if (!name || __manualNames__.has(name)) continue;
      if (__sources__.has(name)) {
        __collisions__.push([name, __sources__.get(name), filePath]);
        continue;
      }
      const component = __modules__[filePath]?.default;
      if (component === undefined) {
        throw new Error(\`[@localess/vue/vite] \${filePath} has no default export: a .vue file's component is its default export.\`);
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

    export { localessComponents };
  `.trim();
}

/**
 * Vite plugin exposing `virtual:localess-vue-components`: the `components` entries and the components found in
 * `componentsDir` when it is set. Paths are relative to `componentsDir`, or to the project root without one, with
 * `#ExportName` for a named export; one that does not resolve fails the build.
 */
export function vitePluginLocalessComponents(options: ComponentsPluginOptions = {}): Plugin {
  const { componentsDir, components = {} } = options;
  return {
    name: 'vite-plugin-localess-vue-components',
    async resolveId(id: string) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
    },
    async load(id: string) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) {
        return;
      }

      const manualRegistrations: ManualComponentRegistration[] = [];
      for (const [key, rawPath] of Object.entries(components)) {
        const component = componentPath(componentsDir, rawPath);
        const resolved = await this.resolve(component.importPath);
        if (!resolved) {
          throw new Error(`[@localess/vue/vite] components.${key}: "${component.importPath}" does not exist.`);
        }
        manualRegistrations.push({ key, importPath: resolved.id, exportName: component.exportName });
      }

      return { code: generateComponentsModuleCode(componentsDir, manualRegistrations), moduleType: 'js' };
    },
  };
}

export { VIRTUAL_MODULE_ID as VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID };

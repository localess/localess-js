import { schemaTypeName } from '@localess/vue';

/** One component left out of the registry because another took its schema name. */
export interface ComponentCollision {
  /** The schema type name both resolve to. */
  key: string;
  /** The file or `components` entry that is registered. */
  kept: string;
  /** The file or `components` entry that is left out. */
  ignored: string;
}

/** A `components` entry: a schema id and the absolute path of its component. */
export interface ComponentOverride {
  key: string;
  importPath: string;
  exportName?: string;
}

/** One registered component. */
export interface RegisteredComponent {
  /** The schema type name it is registered under. */
  name: string;
  importPath: string;
  exportName?: string;
  /** A `.client.vue` file: rendered with Nuxt's `createClientOnly`, as Nuxt's own loader does. */
  clientOnly: boolean;
  /** The file, or `components.<key>` for an entry. */
  source: string;
}

/** What the registry holds, once collisions are settled. */
export interface ResolvedRegistry {
  /** `components` entries first, in the order given, then files, in the order given. */
  components: RegisteredComponent[];
  /** What was left out. A file replaced by a `components` entry is not a collision. */
  collisions: ComponentCollision[];
  /** `.server.vue` and `.island.vue` files, left out: a server component renders through Nuxt islands only. */
  serverFiles: string[];
}

const MODE_RE = /(?<=\.)(client|server)(?:\.global|\.island)*$/;
const ISLAND_RE = /\.island(?:\.global)?$/;
const MODE_SUFFIX_RE = /(?:\.(?:client|server))?(?:\.global|\.island)*$/;

function baseNameOf(file: string): string {
  return file
    .split(/[\\/]/)
    .pop()!
    .replace(/\.vue$/, '');
}

/** File name without `.vue` and without Nuxt's `.client`, `.server`, `.global` and `.island` suffixes. */
export function componentFileNameOf(file: string): string {
  return baseNameOf(file).replace(MODE_SUFFIX_RE, '');
}

/** The file's mode, read from its suffixes as Nuxt reads them: `.island` is a server component. */
export function componentModeOf(file: string): 'client' | 'server' | 'all' {
  const name = baseNameOf(file);
  if (ISLAND_RE.test(name)) return 'server';
  return (name.match(MODE_RE)?.[1] as 'client' | 'server' | undefined) ?? 'all';
}

/**
 * Decides which components the registry holds, under one rule shared by the generated template, the
 * build warning and the DevTools panel: a `components` entry always wins over a file with its schema
 * name, silently; otherwise the first file, or entry, to take a name keeps it. Names are schema type
 * names (`schemaTypeName`), so `hero-banner.vue` and `HeroBanner.vue` both take `HeroBanner`.
 */
export function resolveComponentRegistry(files: string[], overrides: ComponentOverride[]): ResolvedRegistry {
  const holders = new Map<string, { source: string; override: boolean }>();
  const collisions: ComponentCollision[] = [];
  const components: RegisteredComponent[] = [];
  const serverFiles: string[] = [];

  for (const override of overrides) {
    const name = schemaTypeName(override.key);
    const source = `components.${override.key}`;
    const holder = holders.get(name);
    if (holder) {
      collisions.push({ key: name, kept: holder.source, ignored: source });
      continue;
    }
    holders.set(name, { source, override: true });
    components.push({
      name,
      importPath: override.importPath,
      exportName: override.exportName,
      clientOnly: componentModeOf(override.importPath) === 'client',
      source,
    });
  }

  for (const file of files) {
    if (componentModeOf(file) === 'server') {
      serverFiles.push(file);
      continue;
    }
    const name = schemaTypeName(componentFileNameOf(file));
    if (!name) continue;
    const holder = holders.get(name);
    if (holder) {
      if (!holder.override) collisions.push({ key: name, kept: holder.source, ignored: file });
      continue;
    }
    holders.set(name, { source: file, override: false });
    components.push({ name, importPath: file, clientOnly: componentModeOf(file) === 'client', source: file });
  }

  return { components, collisions, serverFiles };
}

/** The build warning for {@link ResolvedRegistry.collisions}, with paths shown as `format` returns them. */
export function formatCollisionWarning(collisions: ComponentCollision[], format: (source: string) => string = source => source): string {
  return [
    '[@localess/nuxt] Two components resolve to one schema name, so only the first is registered:',
    ...collisions.map(c => `  "${c.key}": ${format(c.kept)} is used, ${format(c.ignored)} is ignored`),
    'Rename or remove the ignored one: a schema has one component.',
  ].join('\n');
}

/** The build warning for {@link ResolvedRegistry.serverFiles}, with paths shown as `format` returns them. */
export function formatServerFileWarning(files: string[], format: (source: string) => string = source => source): string {
  return [
    '[@localess/nuxt] Server components are not registered, so their schemas have no component:',
    ...files.map(file => `  ${format(file)}`),
    'A .server.vue component renders through Nuxt islands only: rename it to .vue, or wrap <NuxtIsland> in a .vue file.',
  ].join('\n');
}

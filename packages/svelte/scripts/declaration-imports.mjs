import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RELATIVE_SPECIFIER = /((?:from|import)\s*\(?\s*['"])(\.{1,2}\/[^'"]+)(['"])/g;

/**
 * Appends `.js` to every relative `.svelte` specifier in a declaration file. svelte-package keeps `./X.svelte` in the
 * `.d.ts` it emits; under `moduleResolution: "nodenext"` TypeScript doesn't append an extension to look for
 * `X.svelte.d.ts`, so it falls back to Svelte's ambient `*.svelte` module and the component loses its types.
 * `./X.svelte.js` resolves to `X.svelte.d.ts` under every resolution mode.
 *
 * @param {string} content
 * @returns {string}
 */
export function rewriteSvelteImports(content) {
  return content.replace(RELATIVE_SPECIFIER, (match, before, specifier, after) =>
    specifier.endsWith('.svelte') ? `${before}${specifier}.js${after}` : match,
  );
}

/**
 * The relative specifiers of a declaration file whose declaration file doesn't exist next to it.
 *
 * @param {string} file
 * @param {string} content
 * @returns {string[]}
 */
export function unresolvedImports(file, content) {
  return [...content.matchAll(RELATIVE_SPECIFIER)]
    .map(match => match[2])
    .filter(specifier => !existsSync(join(dirname(file), specifier.replace(/\.js$/, '.d.ts'))));
}

/**
 * @param {string} dir
 * @returns {AsyncGenerator<string>}
 */
async function* declarationFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* declarationFiles(path);
    else if (entry.name.endsWith('.d.ts')) yield path;
  }
}

/**
 * Rewrites the declaration files under `dir` and fails if any relative import in them doesn't resolve.
 *
 * @param {string} dir
 */
export async function fixDeclarationImports(dir) {
  const problems = [];
  for await (const file of declarationFiles(dir)) {
    const content = await readFile(file, 'utf8');
    const rewritten = rewriteSvelteImports(content);
    if (rewritten !== content) await writeFile(file, rewritten);
    for (const specifier of unresolvedImports(file, rewritten)) {
      problems.push(`${relative(dir, file)}: '${specifier}' has no declaration file`);
    }
  }
  if (problems.length > 0) throw new Error(`Unresolved imports in the emitted declarations:\n${problems.join('\n')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await fixDeclarationImports(process.argv[2] ?? 'dist');
}

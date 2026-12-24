#!/usr/bin/env node
/**
 * Type-checks the code examples of the docs against the built packages: `packages/<name>/docs/*.md`, every
 * README and AGENTS.md, and `UPGRADING.md`.
 *
 * Usage:
 *   node scripts/verify-doc-examples.mjs               # every example
 *   node scripts/verify-doc-examples.mjs react vue     # only the examples checked by these checkers
 *
 * Run it after the build: the examples import each package's `dist/`.
 *
 * Each example becomes a file of its own in `.cache/doc-examples/`, checked by its framework's own
 * checker (`tsc`, `vue-tsc`, `svelte-check`, `astro check`, Angular's compiler), and an error is reported at its line
 * in the Markdown. What an example leaves out is not an error:
 *
 * - a file of the reader's app it imports. When another example of the same page shows that file, it is
 *   the one imported; otherwise everything imported from it is `any`.
 * - in an example that does not name its file, a name it does not declare. An example without any import
 *   (a fragment) gets the exports of the Localess packages it uses, the content types and a `client`, so
 *   its options and calls are still checked. One with imports that misses the import of a package is an error.
 *
 * An example names its file in its first line: `// src/main.ts`. A note in parentheses after it says that it
 * shows a part of that file: `// src/main.ts (below the imports)`. Of a "before" and "after" example only the
 * code after `// after` is checked. A line with `// compile error` below it has to be one.
 */

import { spawn } from 'node:child_process';
import { existsSync, globSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

import ts from 'typescript';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = join(ROOT, 'scripts/doc-examples');
const OUTPUT = join(ROOT, '.cache/doc-examples');

const EXTENSIONS = { ts: 'ts', typescript: 'ts', tsx: 'tsx', js: 'js', vue: 'vue', svelte: 'svelte', astro: 'astro' };

// ─── Reading the examples ────────────────────────────────────────────────────

/** A comment that only names a file, maybe with a note after it: `// src/main.ts, before the app mounts`. */
const FILE_COMMENT =
  /^\s*(?:\/\/|<!--)\s*(?:after:\s*)?((?:[\w$@~[\]().+-]+\/)*[\w$[\]().+-]+\.(?:ts|tsx|js|mts|mjs|vue|svelte|astro))(?=$|[\s,:])/;

const PART_OF_FILE = /^\s*(?:\/\/|<!--)\s*\S+ (?:\(|below )/;

const BEFORE = /^\s*(\/\/|<!--) before\b/i;
const AFTER = /^\s*(\/\/|<!--) after\b/i;

/** The lines of an example with its "before" code blanked out, so line numbers still match. */
export function withoutBefore(lines) {
  let before = false;
  return lines.map(line => {
    if (AFTER.test(line)) before = false;
    else if (BEFORE.test(line)) before = true;
    return before || /\S.*(\/\/ before|<!-- before -->)$/.test(line) ? '' : line;
  });
}

/** Every code example of a Markdown file: the heading above it, its language, the file it names, its lines, and the Markdown line of the first one. */
export function examples(text) {
  const lines = text.split(/\r?\n/);
  const found = [];
  let open = null;
  let heading = '';
  lines.forEach((line, index) => {
    if (open === null) heading = /^#+ (.*)$/.exec(line)?.[1] ?? heading;
    const fence = /^(\s*)(`{3,})\s*(\S*)/.exec(line);
    if (open === null) {
      if (fence) open = { indent: fence[1].length, marker: fence[2], language: fence[3], index };
      return;
    }
    if (!fence || fence[2].length < open.marker.length || fence[3]) return;
    const extension = EXTENSIONS[open.language];
    if (extension) {
      const body = withoutBefore(lines.slice(open.index + 1, index).map(it => it.slice(open.indent)));
      if (body.some(it => it.trim())) found.push(...files(body, extension, open.index + 2).map(it => ({ ...it, heading })));
    }
    open = null;
  });
  return found;
}

/** An example that shows several files, each under its own file comment, as one example per file. */
function files(lines, extension, line) {
  const starts = lines.flatMap((it, index) => {
    const file = FILE_COMMENT.exec(it)?.[1];
    return file && (index <= 1 || !lines[index - 1].trim()) ? [{ index, file }] : [];
  });
  if (starts.length < 2) return [{ file: starts[0]?.file, extension, lines, line }];
  return starts.map(({ index, file }, position) => {
    const from = position === 0 ? 0 : index;
    return { file, extension, lines: lines.slice(from, starts[position + 1]?.index), line: line + from };
  });
}

const IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(?<!\/\/.*)(['"])([^'"\n]+)\2/g;

/** Whether an example starts with imports of its own; a fragment has none. */
const hasImports = example => example.lines.some(it => /^\s*import\s/.test(it));

export const imports = lines => [...lines.join('\n').matchAll(IMPORT)].map(match => match[3]);

// ─── Checkers ────────────────────────────────────────────────────────────────

const bin = name => join(ROOT, 'node_modules/.bin', name);

/** `path(line,column): error TS1234: message`, as `tsc`, `vue-tsc` and `ngc` print it without colours. */
const TSC_ERROR = /^(.+?)[(:](\d+)[,:](\d+)\)?(?: -|:) error ((?:TS|NG)-?\d+): (.*)$/;

function tscErrors(output) {
  const errors = [];
  for (const line of output.split('\n')) {
    const match = TSC_ERROR.exec(line);
    if (match) errors.push({ file: match[1], line: Number(match[2]), code: match[4], message: match[5] });
    else if (/^error /.test(line)) errors.push({ message: line });
    else if (/^\s+[^\s~]/.test(line) && errors.length) errors.at(-1).message += `\n${line}`;
  }
  return errors;
}

/** `<time> {"type":"ERROR","filename":…,"start":{"line":…},"message":…,"code":…}`, one per line, lines counted from 0. */
function svelteErrors(output) {
  return output.split('\n').flatMap(line => {
    const json = /^\d+ (\{.*\})$/.exec(line)?.[1];
    if (!json) return [];
    const it = JSON.parse(json);
    if (it.type !== 'ERROR') return [];
    return [
      { file: it.filename, line: it.start.line + 1, code: typeof it.code === 'number' ? `TS${it.code}` : it.code, message: it.message },
    ];
  });
}

/** `path:line:column - error ts(1234): message`. */
function astroErrors(output) {
  return output.split('\n').flatMap(line => {
    const match = /^(.+?):(\d+):(\d+) - error (?:ts\((\d+)\)|astro\((\d+)\)|(\S+)): (.*)$/.exec(line);
    if (!match) return [];
    return [{ file: match[1], line: Number(match[2]), code: match[4] ? `TS${match[4]}` : (match[5] ?? match[6]), message: match[7] }];
  });
}

const BASE = {
  strict: true,
  noImplicitAny: false,
  noEmit: true,
  skipLibCheck: true,
  target: 'ES2024',
  module: 'ESNext',
  moduleResolution: 'bundler',
  moduleDetection: 'force',
  allowImportingTsExtensions: true,
  allowJs: true,
  checkJs: true,
  esModuleInterop: true,
  resolveJsonModule: true,
  lib: ['ES2024', 'DOM', 'DOM.Iterable'],
  types: ['node', 'vite/client'],
};

/**
 * Each checker with the packages whose examples it checks; the first whose `packages` match an example's imports, or
 * else its package, takes it. `react` also checks the packages without a framework.
 */
export const CHECKERS = {
  angular: {
    packages: /^@(angular|analogjs|localess\/angular)(\/|$)/,
    command: [process.execPath, join(FIXTURES, 'angular/check.mjs')],
    options: {
      ...BASE,
      allowJs: false,
      checkJs: false,
      allowImportingTsExtensions: undefined,
      experimentalDecorators: true,
    },
    // Its published files, which only the build writes; AnalogJS is installed in its playgrounds only.
    links: { '@localess/angular': 'packages/angular/dist', '@analogjs': 'playgrounds/analog-ssr/node_modules/@analogjs' },
    angularCompilerOptions: { strictTemplates: true, strictInjectionParameters: true },
    parse: tscErrors,
  },
  // Apart from Vue: its auto-imports would hide an import a Vue example misses.
  nuxt: {
    packages: /^(nuxt|#app|@localess\/nuxt)(\/|$)/,
    command: [bin('vue-tsc'), '-p', 'tsconfig.json', '--pretty', 'false'],
    options: BASE,
    parse: tscErrors,
  },
  vue: {
    packages: /^(vue|@localess\/vue)(\/|$)/,
    extensions: ['vue'],
    command: [bin('vue-tsc'), '-p', 'tsconfig.json', '--pretty', 'false'],
    options: BASE,
    parse: tscErrors,
  },
  svelte: {
    packages: /^(svelte|@sveltejs\/[\w-]+|@localess\/svelte|\$app)(\/|$)/,
    extensions: ['svelte'],
    command: [bin('svelte-check'), '--tsconfig', 'tsconfig.json', '--output', 'machine-verbose', '--threshold', 'error'],
    options: BASE,
    parse: svelteErrors,
  },
  astro: {
    packages: /^(astro|@astrojs\/[\w-]+|@localess\/astro)([/:]|$)/,
    extensions: ['astro'],
    command: [bin('astro'), 'check', '--noSync', '--minimumSeverity', 'error'],
    options: { ...BASE, jsx: 'preserve' },
    parse: astroErrors,
  },
  react: {
    packages: /^/,
    command: [bin('tsc'), '-p', 'tsconfig.json', '--pretty', 'false'],
    options: { ...BASE, jsx: 'react-jsx' },
    parse: tscErrors,
  },
};

/** The checker of an example: its page's (`vue/docs/nuxt.md`), its package's or its heading's ("### Angular"); else by its extension, then by what it imports. */
export function checkerOf(example, document) {
  const names = Object.keys(CHECKERS).filter(it => it !== 'react');
  const packageName = document.startsWith('packages/') ? document.split('/')[1] : 'root';
  const sources = imports(example.lines);
  return (
    names.find(name => name === basename(document, '.md')) ??
    names.find(name => CHECKERS[name].packages.test(`@localess/${packageName}`)) ??
    (packageName === 'root' ? names.find(name => example.heading?.toLowerCase().startsWith(name)) : undefined) ??
    names.find(name => CHECKERS[name].extensions?.includes(example.extension)) ??
    names.find(name => sources.some(it => CHECKERS[name].packages.test(it))) ??
    'react'
  );
}

// ─── Writing the examples ────────────────────────────────────────────────────

const withoutExtension = file => file.replace(/\.(ts|tsx|js|mts|mjs)$/, '');

/** Whether an import names a file of the reader's app: relative, or through an alias (`@/`, `~~/`, `#lib/`, `$lib/`). */
const isAppFile = source => /^(\.{1,2}\/|@\/|~~?\/|#(?!app\b|localess\b|imports\b)|\$lib\/)/.test(source);

/** The example of the same page that shows the file `source` names, the nearest one above first. */
export function exampleOf(source, example, page) {
  const wanted = withoutExtension(source.replace(/^(\.{1,2}\/)+|^(@|~~?|#lib|\$lib|#shared)\//g, ''));
  const matches = page.filter(it => {
    if (!it.file || it === example) return false;
    const file = withoutExtension(it.file);
    return file === wanted || file.endsWith(`/${wanted}`) || file === `${wanted}/index` || file.endsWith(`/${wanted}/index`);
  });
  return matches.findLast(it => it.line < example.line) ?? matches[0];
}

/** Modules a framework generates in the reader's app, with a stand-in for their types in `doc-examples/`. */
const GENERATED = [
  [/(^|\/)(\.localess|models)\/localess$/, 'localess'],
  [/^\.\/\$types$/, 'svelte/route-types'],
  [/^\.\/\+types\//, 'react/route-types'],
];

const parses = (text, extension) =>
  ts.transpileModule(text, {
    reportDiagnostics: true,
    fileName: `example.${extension}`,
    compilerOptions: { target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve },
  }).diagnostics.length === 0;

/** A fragment that is not a module by itself: a signature, an entry of a list or object, members of a class, JSX, or a type. The wrapping adds no line. */
const WRAPPERS = [
  ['declare function ', ';'],
  ['[ ', ' ];'],
  ['({ ', ' });'],
  ['type Example = ', ';'],
  ['class Example { ', ' }'],
  ['declare class Example { ', ' }'],
  ['const example = <>', '</>;'],
];

/** The example as a module: itself, or a fragment in the wrapper that makes it parse. An example that never parses stays as it is. */
export function asModule(text, extension) {
  if (!/^(ts|tsx|js)$/.test(extension) || parses(text, extension)) return text;
  const [, head, body] = /^((?:\s*(?:\/\/.*|import\b[^;]*;))*\s*)([\s\S]*)$/.exec(text);
  const fits = WRAPPERS.map(([start, end]) => `${head}${start}${body}\n${end}`).find(it => parses(it, extension));
  return fits ?? text;
}

const CLIENT = `declare const client: import('@localess/client').LocalessClient;`;

/** What a missing app file exports, for the names an example imports from it: `any`, as a value and as a type, and the client a file called `client`. */
function missingFile(names) {
  const lines = [...new Set(names)]
    .filter(it => it !== 'default')
    .map(it =>
      it === 'client' ? CLIENT.replace('declare', 'export declare') : `export declare const ${it}: any;\nexport type ${it} = any;`
    );
  return `${lines.join('\n')}\ndeclare const example: any;\nexport default example;\n`;
}

/** The names of `import { a, type b as c } from 'source'` and of `import('source').then(m => m.a)`. */
export function namesFrom(source, text) {
  const lazy = [...text.matchAll(/\bimport\(['"]([^'"]+)['"]\)\.then\(\(?(\w+)\)? => \2\.(\w+)/g)]
    .filter(it => it[1] === source)
    .map(it => it[3]);
  const named = [...text.matchAll(/\bimport\s+(?:type\s+)?(?:\w+\s*,\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)]
    .filter(match => match[2] === source)
    .flatMap(match => match[1].split(','))
    .map(
      it =>
        it
          .trim()
          .replace(/^type\s+/, '')
          .split(/\s+as\s+/)[0]
    )
    .filter(Boolean);
  return [...named, ...lazy];
}

// ─── What a fragment may use without an import ────────────────────────────────

const LOCALESS_PACKAGES = ['client', 'richtext', 'schema', 'live-preview', 'model'];

/** Each Localess package's exports, as a map of the name to the entry point it is imported from. */
function packageExports() {
  const entries = globSync('packages/*/package.json', { cwd: ROOT }).flatMap(file => {
    const folder = file.split(sep)[1];
    const manifest = folder === 'angular' ? 'packages/angular/dist/package.json' : file;
    const { exports = {} } = JSON.parse(readFileSync(join(ROOT, manifest), 'utf8'));
    return Object.entries(exports).flatMap(([subpath, it]) =>
      it?.types
        ? [{ folder, source: join('@localess', folder, subpath).split(sep).join('/'), types: join(ROOT, dirname(manifest), it.types) }]
        : []
    );
  });
  const program = ts.createProgram(
    entries.map(it => it.types),
    { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true }
  );
  const checker = program.getTypeChecker();
  const byPackage = new Map();
  for (const { folder, source, types } of entries) {
    if (!byPackage.has(folder)) byPackage.set(folder, new Map());
    const symbol = checker.getSymbolAtLocation(program.getSourceFile(types));
    for (const { name } of symbol ? checker.getExportsOfModule(symbol) : []) {
      // `localess` is the default export of `@localess/astro`.
      const known = name === 'default' ? 'localess' : name;
      if (!byPackage.get(folder).has(known)) byPackage.get(folder).set(known, { source, name });
    }
  }
  return byPackage;
}

const declares = (text, name) =>
  new RegExp(
    `\\b(?:interface|type|const|let|function|class|namespace|enum)\\s+${name}\\b|\\bas\\s+${name}\\b|[{,]\\s*${name}\\s*[,}][^=;]*(?:=(?!>)|from\\b)`
  ).test(text);

const WITH_PRELUDE = /^(ts|tsx|js)$/;

/** Imports for what an example uses and leaves out, on one line, to put before its first one. */
function prelude(example, text, exportsOf) {
  if (!WITH_PRELUDE.test(example.extension) || isWhole(example)) return '';
  const code = text.replace(/\/\*[\s\S]*?\*\/|(?<![:'"])\/\/.*/g, '');
  const names = [...new Set(code.match(/(?<![\w$'"-]|(?<!\.\.)\.)[A-Za-z_$][\w$]*/g) ?? [])].filter(it => !declares(code, it));
  const from = new Map();
  const add = (name, { source, name: exported }) =>
    from.set(source, [...(from.get(source) ?? []), exported === name ? name : `${exported} as ${name}`]);
  const types = join(OUTPUT, 'types/localess');
  const folders = [example.document.split(sep)[1], example.checker, ...LOCALESS_PACKAGES].filter(it => exportsOf.has(it));
  for (const name of names) {
    const source = folders.map(it => exportsOf.get(it).get(name)).find(Boolean);
    if (source) {
      if (!hasImports(example)) add(name, source);
    } else if (CONTENT_TYPES.has(name) && new RegExp(`[<|]\\s*${name}\\b|\\bas ${name}\\b|:\\s*${name}\\s*[;)=]`).test(code))
      add(name, { source: relative(dirname(example.path), types).split(sep).join('/'), name });
  }
  const lines = [...from].map(([source, all]) => `import { ${all.join(', ')} } from '${source}';`);
  if (names.includes('client') && /(?<![.\w])client\.\w/.test(code)) lines.push(example.extension === 'js' ? '' : CLIENT);
  return lines.map(it => `${it} `).join('');
}

const CONTENT_TYPES = new Set([...readFileSync(join(FIXTURES, 'localess.d.ts'), 'utf8').matchAll(/^export type (\w+)/gm)].map(it => it[1]));

function write(example, page, others, exportsOf) {
  const from = dirname(example.path);
  const to = path => {
    const target = relative(from, path).split(sep).join('/');
    return target.startsWith('.') ? target : `./${target}`;
  };
  mkdirSync(from, { recursive: true });
  const code = example.lines.join('\n');
  let missing = 0;
  const text = code.replace(IMPORT, (all, keyword, quote, source) => {
    if (!isAppFile(source)) return all;
    const generated = GENERATED.find(([pattern]) => pattern.test(source))?.[1];
    if (generated) return `${keyword}${quote}${to(join(OUTPUT, 'types', generated))}${quote}`;
    const shown =
      exampleOf(
        source,
        example,
        page.filter(it => it.checker === example.checker)
      ) ?? (/\/\w.*\//.test(source) ? exampleOf(source, example, others) : undefined);
    if (shown)
      return `${keyword}${quote}${to(/\.(vue|svelte|astro)$/.test(shown.path) ? shown.path : withoutExtension(shown.path))}${quote}`;
    const name = `app-file-${++missing}`;
    writeFileSync(join(from, `${name}.ts`), missingFile(namesFrom(source, code)));
    return `${keyword}${quote}./${name}${quote}`;
  });
  const module = asModule(text, example.extension);
  writeFileSync(example.path, prelude(example, module, exportsOf) + module);
}

/** Every example of the docs, placed at `path` in its checker's folder. */
function collect() {
  const documents = ['packages/*/docs/*.md', 'packages/*/{README,AGENTS}.md', 'README.md', 'UPGRADING.md'].flatMap(it =>
    globSync(it, { cwd: ROOT })
  );
  return documents.sort().map(document => {
    return examples(readFileSync(join(ROOT, document), 'utf8')).map(example => {
      const checker = checkerOf(example, document.split(sep).join('/'));
      const folder = `${document.replace(/\.md$/, '').replaceAll(sep, '-')}/L${example.line}`;
      const name = basename(example.file ?? '').replace(/[[\]().$]+(?=.*\.)/g, '_') || `example.${example.extension}`;
      return { ...example, document, checker, path: join(OUTPUT, checker, folder, name) };
    });
  });
}

// ─── Running ─────────────────────────────────────────────────────────────────

function run([command, ...args], cwd) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', CI: '1', ASTRO_TELEMETRY_DISABLED: '1' },
    });
    let output = '';
    child.stdout.on('data', it => (output += it));
    child.stderr.on('data', it => (output += it));
    child.on('error', fail);
    child.on('close', code => done({ code, output }));
  });
}

/** "Cannot find name", "No value exists in scope for the shorthand property". */
const MISSING_NAME = ['TS2304', 'TS2552', 'TS18004', 'TS2503', 'TS2582'];

/** What follows from a name that is not there ("'link' is of type 'unknown'", "'any' does not satisfy 'never'"), and a `return` without its function. */
const PART_OF_CODE = ['TS18046', 'TS1108', 'TS1360'];

/** What an object without the properties an `// ...` line stands for gives. A property that does not exist has a code of its own. */
const MISSING_PROPERTY = ['TS2322', 'TS2345', 'TS2739', 'TS2740', 'TS2741'];
const ELLIPSIS = /^\s*(\/\/ )?(\.\.\.|…)$/;

/** A line of an API reference: the package has to export the name. */
const EXPORTED = /^export (type )?\{/;

/** `any<Type>()`: only a missing app file is `any`. */
const UNTYPED_CALL = 'TS2347';

/** What a Vue template uses from a `<script>` its example does not show. */
const MISSING_IN_TEMPLATE = /^Property '\w+' does not exist on type '(Create)?ComponentPublicInstance</;

/** Whether an example shows a whole file, so every name in it has to be declared or imported. The upgrade guide shows only what changes. */
const isWhole = example =>
  Boolean(example.file) &&
  example.document !== 'UPGRADING.md' &&
  hasImports(example) &&
  !example.lines.slice(0, 2).some(it => PART_OF_FILE.test(it));

const isIgnored = (example, { line, code, message }, exported) => {
  if (code === UNTYPED_CALL) return true;
  if (MISSING_PROPERTY.includes(code) && example.lines.some(it => ELLIPSIS.test(it))) return true;
  if (isWhole(example) || EXPORTED.test(example.lines[line - 1] ?? '')) return false;
  if (PART_OF_CODE.includes(code)) return true;
  if (MISSING_IN_TEMPLATE.test(message) && !example.lines.some(it => it.startsWith('<script'))) return true;
  if (!MISSING_NAME.includes(code)) return false;
  const name = /'([^']+)'/.exec(message)?.[1];
  // The prelude imported every export of ours the example uses, so this one does not exist.
  if (/locales/i.test(name) && WITH_PRELUDE.test(example.extension)) return false;
  return !hasImports(example) || !exported.has(name);
};

async function check(name, all) {
  const checker = CHECKERS[name];
  const cwd = join(OUTPUT, name);
  const exported = new Set(
    all.flatMap(it =>
      imports(it.lines)
        .filter(source => !isAppFile(source))
        .flatMap(source => namesFrom(source, it.lines.join('\n')))
    )
  );
  const byPath = new Map(all.filter(it => it.checker === name).map(it => [it.path, it]));
  if (!byPath.size) return { name, count: 0, problems: [] };
  for (const [name, target] of Object.entries(checker.links ?? {})) {
    mkdirSync(dirname(join(cwd, 'node_modules', name)), { recursive: true });
    symlinkSync(join(ROOT, target), join(cwd, 'node_modules', name), 'dir');
  }
  const { angularCompilerOptions } = checker;
  const include = ['./packages-*/**/*', './README/**/*', './UPGRADING/**/*', '../types/*.d.ts', `../types/${name}/*.d.ts`];
  writeFileSync(join(cwd, 'tsconfig.json'), JSON.stringify({ compilerOptions: checker.options, angularCompilerOptions, include }, null, 2));
  const { code, output } = await run(checker.command, cwd);
  const errors = checker.parse(stripVTControlCharacters(output));
  const expected = new Set(
    [...byPath.values()].flatMap(it =>
      it.lines.flatMap((line, index) => (/^\s*\/\/ compile error/.test(line) ? [`${it.path}:${index}`] : []))
    )
  );
  const problems = errors.flatMap(error => {
    const example = error.file && byPath.get(resolve(cwd, error.file));
    if (!example) return [`${name}: ${error.file ? `${error.file}:${error.line} ` : ''}${error.message}`];
    if (expected.has(`${example.path}:${error.line}`)) {
      expected.delete(`${example.path}:${error.line}`);
      return [];
    }
    if (isIgnored(example, error, exported)) return [];
    return [`${example.document}:${example.line + error.line - 1} ${error.code}: ${error.message}`];
  });
  for (const it of expected) {
    const [path, line] = it.split(/:(?=\d+$)/);
    const example = byPath.get(path);
    problems.push(`${example.document}:${example.line + Number(line) - 1} compiles, and the example says it is a compile error`);
  }
  if (code !== 0 && errors.length === 0) problems.push(`${name}: the checker failed\n${output}`);
  return { name, count: byPath.size, problems };
}

export async function verifyDocExamples(only = []) {
  const pages = collect();
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(join(OUTPUT, 'types'), { recursive: true });
  for (const file of globSync('**/*.d.ts', { cwd: FIXTURES })) {
    mkdirSync(dirname(join(OUTPUT, 'types', file)), { recursive: true });
    writeFileSync(join(OUTPUT, 'types', file), readFileSync(join(FIXTURES, file)));
  }
  const exportsOf = packageExports();
  for (const page of pages)
    for (const example of page) {
      const others = pages.flat().filter(it => it.checker === example.checker && dirname(it.document) === dirname(example.document));
      write(example, page, others, exportsOf);
    }
  const names = Object.keys(CHECKERS).filter(it => only.length === 0 || only.includes(it));
  return Promise.all(names.map(name => check(name, pages.flat())));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv.slice(2);
  const unknown = only.filter(it => !(it in CHECKERS));
  if (unknown.length) {
    console.error(`Unknown checker: ${unknown.join(', ')}. Use ${Object.keys(CHECKERS).join(', ')}.`);
    process.exit(1);
  }
  if (!existsSync(join(ROOT, 'packages/react/dist/index.d.ts'))) {
    console.error('Build the packages first: npm run build');
    process.exit(1);
  }
  const results = await verifyDocExamples(only);
  for (const { name, count, problems } of results) {
    console.log(`${problems.length ? '✗' : '✓'} ${name}: ${count} examples, ${problems.length} problems`);
    for (const problem of problems) console.error(`  ${problem}`);
  }
  if (results.some(it => it.problems.length)) process.exit(1);
}

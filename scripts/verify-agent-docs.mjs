#!/usr/bin/env node
/**
 * Checks the agent docs a package ships: `AGENTS.md` and `docs/*.md` (ADR 014).
 *
 * Usage:
 *   node scripts/verify-agent-docs.mjs            # every package that has an AGENTS.md
 *   node scripts/verify-agent-docs.mjs react vue  # only these
 *
 * Run it after the build: the export check reads each entry point's `.d.ts` from `dist/`.
 *
 * `localess agents-md` copies each package's `AGENTS.md`, from its first `## ` heading on, into the
 * user's project, where it is in every agent session's context. So that part has a byte budget, and
 * no `@` may start a word outside code, which Claude Code would read as an import. Everything else
 * here keeps the docs usable from inside `node_modules`: every link resolves to a shipped file and
 * heading, every doc is in the index, and every export is documented.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Bytes of `AGENTS.md` from its first `## ` heading on: the part copied into every user's project. */
export const INLINED_BUDGET = 4096;

// ─── Markdown ────────────────────────────────────────────────────────────────

/** The text with fenced code blocks blanked out, line count kept, so line numbers still match. */
function withoutFences(text) {
  let fence = null;
  return text
    .split(/\r?\n/)
    .map(line => {
      const opener = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (fence === null && opener) {
        fence = opener;
        return '';
      }
      if (fence !== null) {
        if (opener && opener[0] === fence[0] && opener.length >= fence.length) fence = null;
        return '';
      }
      return line;
    })
    .join('\n');
}

const withoutCodeSpans = line => line.replace(/`[^`]*`/g, '');

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** The anchors of a Markdown file, with GitHub's `-1`, `-2` suffixes for repeated headings. */
export function anchors(text) {
  const seen = new Map();
  const result = new Set();
  for (const line of withoutFences(text).split('\n')) {
    const heading = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line)?.[1];
    if (heading === undefined) continue;
    const base = slug(heading);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    result.add(count === 0 ? base : `${base}-${count}`);
  }
  return result;
}

/** Every Markdown link outside code: `[text](target)`, with its line number. */
export function links(text) {
  return withoutFences(text)
    .split('\n')
    .flatMap((line, index) =>
      [...withoutCodeSpans(line).matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map(match => ({ target: match[1], line: index + 1 }))
    );
}

// ─── Checks ──────────────────────────────────────────────────────────────────

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function docFiles(packageDir) {
  const dir = join(packageDir, 'docs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map(name => String(name).split(sep).join('/'))
    .filter(name => name.endsWith('.md'))
    .map(name => `docs/${name}`)
    .sort();
}

/** The `.d.ts` of each subpath the package exports, keyed by its import path (`@localess/react/ssr`). */
function typeEntries(manifest) {
  const entries = {};
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    if (subpath === './package.json') continue;
    const types = typeof target === 'object' ? (target.types ?? target.import?.types ?? target.require?.types) : null;
    entries[`${manifest.name}${subpath.slice(1)}`] = types ?? null;
  }
  return entries;
}

/**
 * Packages whose types others re-export whole: they are documented where they are declared, so a re-export needs
 * no second mention.
 */
const DOCUMENTED_ELSEWHERE = new Set(['@localess/model']);

/** The `name` of the package a file belongs to: the nearest `package.json` above it. */
function owningPackage(file) {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    const manifest = join(dir, 'package.json');
    if (existsSync(manifest)) return readJson(manifest).name;
    if (dirname(dir) === dir) return undefined;
  }
}

/**
 * The names a `.d.ts` exports, read with the TypeScript compiler, and the packages it re-exports whole
 * (`export * from '<package>'`; a relative module is the package's own). Names declared in one of those packages, or in a package in `DOCUMENTED_ELSEWHERE`, are left out:
 * that package documents them.
 */
async function exportedNames(dtsPath) {
  const { default: ts } = await import('typescript');
  const program = ts.createProgram([dtsPath], { noEmit: true, skipLibCheck: true, types: [] });
  const source = program.getSourceFile(dtsPath);
  const checker = program.getTypeChecker();
  const symbol = source && checker.getSymbolAtLocation(source);
  if (!symbol) return { names: [], wholeReexports: [] };
  const wholeReexports = source.statements
    .filter(statement => ts.isExportDeclaration(statement) && !statement.exportClause && statement.moduleSpecifier)
    .map(statement => statement.moduleSpecifier.text)
    .filter(specifier => !specifier.startsWith('.') && !specifier.startsWith('/'));
  const documentedElsewhere = new Set([...DOCUMENTED_ELSEWHERE, ...wholeReexports]);
  const declaredElsewhere = exported => {
    const target = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    const files = (target.declarations ?? []).map(declaration => declaration.getSourceFile().fileName);
    return files.length > 0 && files.every(file => documentedElsewhere.has(owningPackage(file)));
  };
  const names = checker
    .getExportsOfModule(symbol)
    .filter(exported => exported.getName() !== 'default' && !declaredElsewhere(exported))
    .map(exported => exported.getName());
  return { names, wholeReexports: wholeReexports.filter(name => !DOCUMENTED_ELSEWHERE.has(name)) };
}

/**
 * Where a package is published from, and what it publishes. An Angular library is built by ng-packagr into the
 * `dest` of its `ng-package.json`, which holds the published `package.json`; the agent docs reach it as `assets`.
 */
function publication(packageDir) {
  const ngPackagePath = join(packageDir, 'ng-package.json');
  if (!existsSync(ngPackagePath)) {
    const manifest = readJson(join(packageDir, 'package.json'));
    return { publishDir: packageDir, manifest, published: manifest.files ?? [], publishedFrom: 'package.json "files"' };
  }
  const ngPackage = readJson(ngPackagePath);
  const publishDir = join(packageDir, ngPackage.dest ?? 'dist');
  const builtManifest = join(publishDir, 'package.json');
  const manifest = existsSync(builtManifest) ? readJson(builtManifest) : undefined;
  const published = (ngPackage.assets ?? [])
    .map(asset => (typeof asset === 'string' ? asset : (asset.output ?? asset.input ?? '')))
    .map(path => path.replace(/^\.\//, '').split('/')[0]);
  return { publishDir, manifest, published, publishedFrom: 'ng-package.json "assets"' };
}

/**
 * The problems with one package's agent docs, as lines naming the file. With `exports: false` the `.d.ts` check is
 * skipped, for a package that has not been built.
 */
export async function verifyAgentDocs(packageDir, { exports = true } = {}) {
  const problems = [];
  const agentsPath = join(packageDir, 'AGENTS.md');
  if (!existsSync(agentsPath)) return [`AGENTS.md is missing`];
  const agents = readFileSync(agentsPath, 'utf8');
  const docs = docFiles(packageDir);
  const shipped = new Map([['AGENTS.md', agents], ...docs.map(path => [path, readFileSync(join(packageDir, path), 'utf8')])]);

  const firstSection = /^## /m.exec(withoutFences(agents));
  if (!firstSection) problems.push('AGENTS.md has no `## ` heading: `localess agents-md` copies from the first one on');
  else {
    const inlined = Buffer.byteLength(agents.slice(firstSection.index), 'utf8');
    if (inlined > INLINED_BUDGET) {
      problems.push(
        `AGENTS.md: ${inlined} bytes from the first \`## \` heading on, over the ${INLINED_BUDGET}-byte budget; move detail into docs/`
      );
    }
  }

  withoutFences(agents)
    .split('\n')
    .forEach((line, index) => {
      if (/(^|\s)@/.test(withoutCodeSpans(line))) {
        problems.push(
          `AGENTS.md:${index + 1}: an \`@\` starts a word outside code, which Claude Code reads as an import; put it in backticks`
        );
      }
    });

  for (const [path, text] of shipped) {
    for (const { target, line } of links(text)) {
      if (/^[a-z][a-z+.-]*:/i.test(target)) continue;
      const [file, anchor] = target.split('#');
      const resolved =
        file === ''
          ? path
          : relative(packageDir, resolve(packageDir, dirname(path), file))
              .split(sep)
              .join('/');
      if (!shipped.has(resolved)) {
        problems.push(`${path}:${line}: links to ${target}, which is not AGENTS.md or a file in docs/, so it is not in the tarball`);
        continue;
      }
      if (anchor !== undefined && !anchors(shipped.get(resolved)).has(anchor)) {
        problems.push(`${path}:${line}: links to ${target}, but ${resolved} has no heading with that anchor`);
      }
    }
  }

  const indexed = new Set([...withoutFences(agents).matchAll(/`(docs\/[^`#\s]+\.md)(?:#[^`]*)?`/g)].map(match => match[1]));
  for (const path of indexed) if (!shipped.has(path)) problems.push(`AGENTS.md names ${path}, which does not exist`);
  for (const path of docs) if (!indexed.has(path)) problems.push(`${path} is not in the AGENTS.md index, so no agent will find it`);

  const readmePath = join(packageDir, 'README.md');
  if (existsSync(readmePath)) {
    const readme = readFileSync(readmePath, 'utf8');
    const pages = new Map([...shipped, ['README.md', readme]]);
    for (const { target, line } of links(readme)) {
      if (/^[a-z][a-z+.-]*:/i.test(target)) continue;
      const [file, anchor] = target.split('#');
      const resolved = file === '' ? 'README.md' : relative(packageDir, resolve(packageDir, file)).split(sep).join('/').replace(/\/$/, '');
      if (resolved.startsWith('..')) continue;
      if (resolved === 'docs' && existsSync(join(packageDir, 'docs'))) continue;
      if (!pages.has(resolved)) {
        if (anchor === undefined && existsSync(join(packageDir, resolved))) continue;
        problems.push(`README.md:${line}: links to ${target}, which is not in the package`);
        continue;
      }
      if (anchor !== undefined && !anchors(pages.get(resolved)).has(anchor)) {
        problems.push(`README.md:${line}: links to ${target}, but ${resolved} has no heading with that anchor`);
      }
    }
  }

  const { publishDir, manifest, published, publishedFrom } = publication(packageDir);
  const allText = [...shipped.values()].join('\n');
  if (!manifest) {
    if (exports)
      problems.push(`${relative(packageDir, join(publishDir, 'package.json'))} does not exist; build the package before this check`);
  }
  for (const [importPath, dts] of Object.entries(manifest ? typeEntries(manifest) : {})) {
    if (!allText.includes(`\`${importPath}\``)) problems.push(`the entry point \`${importPath}\` is not named in AGENTS.md or docs/`);
    if (!exports || !dts) continue;
    const dtsPath = join(publishDir, dts);
    if (!existsSync(dtsPath)) {
      problems.push(`${dts} does not exist; build the package before this check`);
      continue;
    }
    const { names, wholeReexports } = await exportedNames(dtsPath);
    const undocumented = names.filter(name => !new RegExp(`\\b${name}\\b`).test(allText));
    if (undocumented.length > 0) problems.push(`\`${importPath}\` exports names docs/ never mentions: ${undocumented.sort().join(', ')}`);
    for (const name of wholeReexports) {
      if (!allText.includes(`\`${name}\``)) problems.push(`\`${importPath}\` re-exports all of \`${name}\`, which docs/ never names`);
    }
  }

  for (const required of ['AGENTS.md', 'docs']) {
    if (!published.includes(required)) problems.push(`${publishedFrom} does not list ${required}, so it is not published`);
  }

  return problems;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv.slice(2);
  const packages = readdirSync(join(ROOT, 'packages'))
    .filter(name => existsSync(join(ROOT, 'packages', name, 'AGENTS.md')))
    .filter(name => only.length === 0 || only.includes(name));
  let failed = 0;
  for (const name of packages) {
    const problems = await verifyAgentDocs(join(ROOT, 'packages', name));
    if (problems.length === 0) console.log(`  packages/${name}: agent docs OK`);
    else {
      failed += problems.length;
      console.error(`  packages/${name}:\n${problems.map(problem => `    ${problem}`).join('\n')}`);
    }
  }
  if (failed > 0) {
    console.error(`\n${failed} agent docs problem(s).`);
    process.exit(1);
  }
  console.log(`\nAgent docs of ${packages.length} package(s) are complete.`);
}

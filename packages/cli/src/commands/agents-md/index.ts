import { dirname, join, relative, resolve, sep } from 'node:path';

import { Command } from 'commander';

import { reportError } from '../../errors';
import { deleteFile, fileExists, readFile, writeFile } from '../../file';
import { verbose, VERBOSE_OPTION } from '../../verbose';
import {
  buildBlock,
  guideSection,
  importsAgentsMd,
  ManagedBlockError,
  normalizeEol,
  type PackageGuide,
  removeBlock,
  staleSkillReferences,
  upsertBlock,
} from './block';

interface AgentsMdOptions {
  dir?: string;
  check?: boolean;
  dryRun?: boolean;
  remove?: boolean;
  claudeMd: boolean;
}

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

/** An error whose message is the whole explanation, printed as is. */
class AgentsMdError extends Error {}

/** A path as the user sees it: relative to the working directory. */
const shown = (path: string) => relative(process.cwd(), path) || '.';

const slashed = (path: string) => path.split(sep).join('/');

async function readJson(path: string): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(path));
  } catch (error) {
    throw new AgentsMdError(`Cannot read ${shown(path)}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new AgentsMdError(`Cannot read ${shown(path)}: not a JSON object`);
  return value as Record<string, unknown>;
}

/** The `@localess/*` packages `package.json` names in any of its dependency lists, sorted. */
function localessDependencies(manifest: Record<string, unknown>): string[] {
  const names = DEPENDENCY_FIELDS.flatMap(field => Object.keys((manifest[field] as Record<string, string> | undefined) ?? {}));
  return [...new Set(names.filter(name => name.startsWith('@localess/')))].sort();
}

/** Whether `dir` is the top of a repository or workspace, where the search for `node_modules` stops. */
async function isRepositoryRoot(dir: string): Promise<boolean> {
  if ((await fileExists(join(dir, '.git'))) || (await fileExists(join(dir, 'pnpm-workspace.yaml')))) return true;
  const manifest = join(dir, 'package.json');
  if (!(await fileExists(manifest))) return false;
  try {
    return 'workspaces' in JSON.parse(await readFile(manifest));
  } catch {
    return false;
  }
}

/** The folder of an installed package: `node_modules/<name>` in `from` or a folder above it, up to the repository root. */
async function findPackage(name: string, from: string): Promise<{ dir: string | null; pnp: boolean }> {
  let pnp = false;
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', ...name.split('/'));
    if (await fileExists(join(candidate, 'package.json'))) return { dir: candidate, pnp };
    pnp ||= await fileExists(join(dir, '.pnp.cjs'));
    if (dirname(dir) === dir || (await isRepositoryRoot(dir))) return { dir: null, pnp };
  }
}

/** Reads the guide of every package, or fails, naming each one that is not installed. */
async function readGuides(names: string[], projectDir: string): Promise<PackageGuide[]> {
  const found = await Promise.all(names.map(async name => ({ name, ...(await findPackage(name, projectDir)) })));
  const missing = found.filter(({ dir }) => dir === null);
  if (missing.length > 0) {
    const list = missing.map(({ name }) => name).join(', ');
    if (missing.some(({ pnp }) => pnp)) {
      throw new AgentsMdError(
        `Cannot find ${list} in node_modules. Yarn Plug'n'Play keeps packages in zip files, which agents cannot open by path; set "nodeLinker: node-modules" in .yarnrc.yml and install again.`
      );
    }
    throw new AgentsMdError(`Not installed: ${list} (listed in package.json). Install your dependencies, then run the command again.`);
  }
  return Promise.all(
    found.map(async ({ name, dir }) => {
      const packageDir = dir as string;
      const manifest = await readJson(join(packageDir, 'package.json'));
      const version = typeof manifest.version === 'string' ? manifest.version : 'of unknown version';
      const agentsPath = join(packageDir, 'AGENTS.md');
      const agents = (await fileExists(agentsPath)) ? await readFile(agentsPath) : null;
      const skill = await fileExists(join(packageDir, 'SKILL.md'));
      verbose(`found ${name} ${version} in ${shown(packageDir)} (${agents !== null ? 'AGENTS.md' : skill ? 'SKILL.md' : 'no guide'})`);
      return { name, version, path: slashed(relative(projectDir, packageDir)), agents, skill };
    })
  );
}

/** Takes the block out of `AGENTS.md`, for `--remove` and for a project that no longer uses a Localess package. */
async function removeFromAgentsMd(agentsPath: string, current: string | null, options: AgentsMdOptions, why: string) {
  const next = current === null ? null : removeBlock(current);
  if (current === null || next === current) {
    console.log([`${shown(agentsPath)} has no Localess block.`, why].filter(Boolean).join(' '));
    return;
  }
  if (options.check)
    throw new AgentsMdError(
      [`${shown(agentsPath)} has a Localess block it no longer needs.`, why, 'Run `npx @localess/cli agents-md`.'].filter(Boolean).join(' ')
    );
  if (options.dryRun) {
    console.log(`Dry run: would remove the Localess block from ${shown(agentsPath)}.`);
    return;
  }
  if ((next as string).trim() === '') {
    await deleteFile(agentsPath);
    console.log(`Removed the Localess block. ${shown(agentsPath)} held nothing else, so it was deleted.`);
    for (const [claudeMd, inClaudeFolder] of [
      [join(dirname(agentsPath), 'CLAUDE.md'), false],
      [join(dirname(agentsPath), '.claude', 'CLAUDE.md'), true],
    ] as const) {
      if ((await fileExists(claudeMd)) && importsAgentsMd(await readFile(claudeMd), inClaudeFolder)) {
        console.error(`${shown(claudeMd)} still imports AGENTS.md, which no longer exists: remove that line if nothing else needs it.`);
      }
    }
    return;
  }
  await writeFile(agentsPath, next as string);
  console.log(`Removed the Localess block from ${shown(agentsPath)}.`);
}

/** Makes Claude Code load `AGENTS.md`, which it does not read on its own: `CLAUDE.md` imports it. */
async function linkClaudeMd(projectDir: string, dryRun: boolean) {
  const candidates = [join(projectDir, 'CLAUDE.md'), join(projectDir, '.claude', 'CLAUDE.md')];
  const existing = (await Promise.all(candidates.map(async path => ((await fileExists(path)) ? path : null)))).find(Boolean);
  if (!existing) {
    if (dryRun) console.log(`Dry run: would create ${shown(candidates[0])} with \`@AGENTS.md\`, so Claude Code reads AGENTS.md.`);
    else {
      await writeFile(candidates[0], '@AGENTS.md\n');
      console.log(`Created ${shown(candidates[0])} with \`@AGENTS.md\`, so Claude Code reads AGENTS.md.`);
    }
    return;
  }
  const text = await readFile(existing);
  if (importsAgentsMd(text, existing !== candidates[0])) {
    verbose(`${shown(existing)} already imports AGENTS.md`);
    return;
  }
  const line = existing === candidates[0] ? '@AGENTS.md' : '@../AGENTS.md';
  if (dryRun) {
    console.log(`Dry run: would add \`${line}\` to ${shown(existing)}, so Claude Code reads AGENTS.md.`);
    return;
  }
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const body = text.replace(/(\r?\n)+$/, '');
  await writeFile(existing, `${body}${body === '' ? '' : `${eol}${eol}`}${line}${eol}`);
  console.log(`Added \`${line}\` to ${shown(existing)}, so Claude Code reads AGENTS.md.`);
}

/** Warns about lines that still load a `SKILL.md` the block now replaces. Changes nothing. */
async function warnStaleSkillReferences(paths: string[], migrated: string[]) {
  if (migrated.length === 0) return;
  for (const path of paths) {
    if (!(await fileExists(path))) continue;
    for (const { line, name } of staleSkillReferences(await readFile(path), migrated)) {
      console.error(
        `${shown(path)}:${line} names the SKILL.md of ${name}, which now only points to its AGENTS.md. The Localess block covers it: remove the line.`
      );
    }
  }
}

async function agentsMd(options: AgentsMdOptions) {
  const projectDir = resolve(options.dir ?? process.cwd());
  const agentsPath = join(projectDir, 'AGENTS.md');
  try {
    await updateAgentsMd(projectDir, agentsPath, options);
  } catch (error) {
    if (error instanceof ManagedBlockError) {
      throw new AgentsMdError(`${shown(agentsPath)} ${error.message}, then run the command again. Nothing was written.`);
    }
    throw error;
  }
}

async function updateAgentsMd(projectDir: string, agentsPath: string, options: AgentsMdOptions) {
  const manifestPath = join(projectDir, 'package.json');
  if (!(await fileExists(manifestPath))) {
    throw new AgentsMdError(`No package.json in ${shown(projectDir)}. Run the command in your app's folder, or pass --dir.`);
  }
  const names = localessDependencies(await readJson(manifestPath));
  const current = (await fileExists(agentsPath)) ? await readFile(agentsPath) : null;

  if (options.remove) return removeFromAgentsMd(agentsPath, current, options, '');
  if (names.length === 0) {
    return removeFromAgentsMd(agentsPath, current, options, `${shown(manifestPath)} lists no @localess/* package.`);
  }

  const guides = await readGuides(names, projectDir);
  for (const guide of guides) {
    if (guideSection(guide) === null) console.error(`${guide.name} ${guide.version} ships no agent guide; it is left out.`);
  }
  const listed = guides.filter(guide => guideSection(guide) !== null);
  if (listed.length === 0)
    return removeFromAgentsMd(agentsPath, current, options, 'No installed @localess/* package ships an agent guide.');

  const next = upsertBlock(current, buildBlock(listed));
  const upToDate = current !== null && normalizeEol(current) === normalizeEol(next);
  const summary = listed.map(guide => `${guide.name} ${guide.version}`).join(', ');

  if (options.check) {
    if (!upToDate)
      throw new AgentsMdError(`${shown(agentsPath)} does not match the installed ${summary}. Run \`npx @localess/cli agents-md\`.`);
    console.log(`${shown(agentsPath)} is up to date (${summary}).`);
    return;
  }
  if (upToDate) console.log(`${shown(agentsPath)} is up to date (${summary}).`);
  else if (options.dryRun)
    console.log(`Dry run: would ${current === null ? 'create' : 'update'} ${shown(agentsPath)} with the guides of ${summary}.`);
  else {
    await writeFile(agentsPath, next);
    console.log(`${current === null ? 'Created' : 'Updated'} ${shown(agentsPath)} with the guides of ${summary}.`);
  }

  if (options.claudeMd) await linkClaudeMd(projectDir, options.dryRun === true);
  const migrated = guides.filter(guide => guide.agents !== null).map(guide => guide.name);
  await warnStaleSkillReferences([agentsPath, join(projectDir, 'CLAUDE.md'), join(projectDir, '.claude', 'CLAUDE.md')], migrated);
}

export const agentsMdCommand = new Command('agents-md')
  .description("Copy the agent rules and doc indexes of the installed @localess/* packages into the project's AGENTS.md")
  .option('--dir <path>', 'Folder of the project: its package.json, AGENTS.md and CLAUDE.md (default: the current folder)')
  .option('--check', 'Write nothing; exit 1 when AGENTS.md does not match the installed packages (for CI)')
  .option('--dry-run', 'Print what would change and write nothing')
  .option('--remove', 'Remove the Localess block from AGENTS.md')
  .option(
    '--no-claude-md',
    'Leave CLAUDE.md alone (by default it is created, or given an `@AGENTS.md` line, so Claude Code reads AGENTS.md)'
  )
  .option(...VERBOSE_OPTION)
  .action(async (options: AgentsMdOptions) => {
    try {
      await agentsMd(options);
    } catch (error) {
      if (error instanceof AgentsMdError) console.error(error.message);
      else reportError('Failed to update AGENTS.md', error);
      process.exit(1);
    }
  });

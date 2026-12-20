import { chalkStderr as chalk } from './color';
import { request } from './http';
import { verbose } from './verbose';

const PACKAGE_NAME = '@localess/cli';
const REGISTRY_BASE = `https://registry.npmjs.org/${PACKAGE_NAME}`;
const SKIP_UPDATE_CHECK_ENV_VAR = 'LOCALESS_SKIP_UPDATE_CHECK';

type ParsedVersion = {
  major: number;
  minor: number;
  patch: number;
  preRelease: string | null; // e.g. "dev.20260513180146" or null for stable
};

export function parseVersion(v: string): ParsedVersion {
  const [core, preRelease = null] = v.split('-') as [string, string | undefined];
  const parts = core.split('.').map(Number);
  return {
    major: parts[0] ?? 0,
    minor: parts[1] ?? 0,
    patch: parts[2] ?? 0,
    preRelease: preRelease ?? null,
  };
}

export function isNewer(candidate: string, current: string): boolean {
  const l = parseVersion(candidate);
  const c = parseVersion(current);

  if (l.major !== c.major) return l.major > c.major;
  if (l.minor !== c.minor) return l.minor > c.minor;
  if (l.patch !== c.patch) return l.patch > c.patch;

  // Same major.minor.patch: stable beats dev
  if (l.preRelease === null && c.preRelease !== null) return true;
  if (l.preRelease !== null && c.preRelease === null) return false;

  // Both pre-release: compare timestamp strings lexicographically
  if (l.preRelease !== null && c.preRelease !== null) {
    return l.preRelease > c.preRelease;
  }

  return false; // identical
}

async function fetchTag(tag: string, signal: AbortSignal): Promise<string | null> {
  try {
    const res = await request(`${REGISTRY_BASE}/${tag}`, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { version: string };
    return data.version;
  } catch {
    return null;
  }
}

function visibleLength(s: string): number {
  // eslint-disable-next-line no-control-regex -- intentionally strips ANSI escape codes
  return s.replace(/\u001B\[[0-9;]*m/g, '').length;
}

/**
 * Renders lines inside a box for stderr, padded to the widest line.
 *
 * Width is measured with {@link visibleLength} so ANSI colour codes don't inflate it.
 *
 * @param lines - Already-coloured content lines, each with its own leading/trailing spacing.
 * @param color - Border colour.
 * @returns The boxed message, with a blank line above and below.
 */
export function buildBox(lines: string[], color: 'yellow' | 'red' = 'yellow'): string {
  const paint = color === 'red' ? chalk.red : chalk.yellow;
  const width = Math.max(...lines.map(visibleLength));
  const pad = (s: string) => s + ' '.repeat(width - visibleLength(s));
  const border = paint('─'.repeat(width + 1));

  return [
    '',
    paint('┌') + border + paint('┐'),
    ...lines.map(line => paint('│') + ' ' + pad(line) + paint('│')),
    paint('└') + border + paint('┘'),
    '',
  ].join('\n');
}

function buildUpdateMessage(currentVersion: string, latestVersion: string, tag: 'latest' | 'dev'): string {
  return buildBox([
    `  Update available: ${chalk.dim(currentVersion)} → ${chalk.green.bold(latestVersion)}  `,
    `  Run ${chalk.cyan(`npm install --save-dev ${PACKAGE_NAME}@${tag}`)} to update  `,
  ]);
}

/**
 * Why the npm update check should not run, or `null` to run it: `LOCALESS_SKIP_UPDATE_CHECK` or `NO_UPDATE_NOTIFIER`
 * set to any value, or `CI` set to anything but `false`/`0` (CI installs from the lockfile, so the notice is noise there).
 */
export function updateCheckSkipReason(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env[SKIP_UPDATE_CHECK_ENV_VAR]) return `${SKIP_UPDATE_CHECK_ENV_VAR} is set`;
  if (env['NO_UPDATE_NOTIFIER']) return 'NO_UPDATE_NOTIFIER is set';
  if (env['CI'] && env['CI'] !== 'false' && env['CI'] !== '0') return 'CI is set';
  return null;
}

/**
 * Asks the npm registry for a newer `@localess/cli`. Returns the notice to print, or `null` when there is none, the
 * check is switched off ({@link updateCheckSkipReason}), or the registry can't be reached within 3 seconds.
 */
export async function checkForUpdate(currentVersion: string): Promise<string | null> {
  const skip = updateCheckSkipReason();
  if (skip) {
    verbose(`update check: skipped, ${skip}`);
    return null;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const isDevVersion = parseVersion(currentVersion).preRelease !== null;

    // Dev version: check both stable and dev tags in parallel; stable wins if both are newer
    // Stable version: check only the latest (stable) tag
    const [stableVersion, devVersion] = await Promise.all([
      fetchTag('latest', controller.signal),
      isDevVersion ? fetchTag('dev', controller.signal) : Promise.resolve(null),
    ]);

    clearTimeout(timeout);

    // Prefer notifying about a stable release over a dev release
    if (stableVersion && isNewer(stableVersion, currentVersion)) {
      return buildUpdateMessage(currentVersion, stableVersion, 'latest');
    }

    if (devVersion && isNewer(devVersion, currentVersion)) {
      return buildUpdateMessage(currentVersion, devVersion, 'dev');
    }

    verbose(
      stableVersion || devVersion ? `update check: ${currentVersion} is up to date` : 'update check: the registry gave no version, ignored'
    );
  } catch {
    // Silently ignore network errors or timeouts
  }
  return null;
}

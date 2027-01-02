import { CLI_COMMAND } from './cli-command';
import { parseVersion } from './version-check';

/** The response header of the Management API that holds the version of Localess, since 5.0.0. */
const VERSION_HEADER = 'x-localess-version';

/**
 * Minimum version of Localess each command needs, keyed by its full command path.
 *
 * `null` means the command never talks to Localess, so no version can apply: `logout`, `schema validate` and
 * `agents-md` only touch local files.
 *
 * Every command must appear here. `platform-version.matrix.test.ts` walks the Commander tree
 * and fails when an entry is missing or stale, so adding a command forces a deliberate choice
 * instead of silently inheriting one.
 *
 * What reads or writes schemas needs 5.4.0: an older Localess doesn't know `deprecated`, and can't say what a push takes off the
 * website. Localess 5.4.0 in turn refuses an older CLI there.
 *
 * The values are minimums, not ranges: a newer Localess, a newer major included, is accepted. What it answers under
 * `/api/management/v1` stays compatible, and an endpoint that can't serve this CLI says so itself, with a `426`
 * ({@link requiredCliVersion}).
 */
export const COMMAND_REQUIREMENTS: Record<string, string | null> = {
  'agents-md': null,
  login: '5.0.0',
  logout: null,
  'schema validate': null,
  'schema pull': '5.4.0',
  'schema diff': '5.4.0',
  'schema push': '5.4.0',
  'translation pull': '5.0.0',
  'translation push': '5.0.0',
  'translation diff': '5.0.0',
  'type generate': '5.4.0',
};

/** What to do with a Localess 4, which has no Management API. */
export const LOCALESS_4_HINT = 'For Localess 4, install the CLI made for it: npm install --save-dev @localess/cli@4';

/** `major.minor.patch` with an optional pre-release. Anything else, e.g. a header a proxy rewrote, reads as unknown. */
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

let runningCommand: string | undefined;

/** Names the command about to run, e.g. `schema push`, whose minimum {@link platformProblem} applies. */
export function setRunningCommand(commandPath: string): void {
  runningCommand = commandPath;
}

/** The version of Localess that sent `response`, or `undefined` when it names none or something else than a version. */
export function platformVersion(response: Response): string | undefined {
  const value = response.headers.get(VERSION_HEADER)?.trim();
  return value && SEMVER.test(value) ? value : undefined;
}

/**
 * Compares two versions by major, then minor, then patch. Pre-release suffixes are ignored,
 * so `4.0.0-dev.1` counts as `4.0.0` — a dev build of a version satisfies that version.
 *
 * @param version - The version to test.
 * @param minimum - The lowest acceptable version.
 * @returns `true` when `version` is greater than or equal to `minimum`.
 */
export function isAtLeast(version: string, minimum: string): boolean {
  const a = parseVersion(version);
  const b = parseVersion(minimum);
  if (a.major !== b.major) return a.major > b.major;
  if (a.minor !== b.minor) return a.minor > b.minor;
  return a.patch >= b.patch;
}

/**
 * Why the running command can't work with the Localess of version `found`, or `undefined` when it can. An unknown
 * version is no problem: only a confirmed one stops a command.
 *
 * @param found - The version {@link platformVersion} read from an answer.
 * @param command - The command's path. Defaults to the one {@link setRunningCommand} named.
 */
export function platformProblem(found: string | undefined, command: string | undefined = runningCommand): string | undefined {
  const minimum = command && COMMAND_REQUIREMENTS[command];
  if (!found || !minimum || isAtLeast(found, minimum)) return undefined;
  return `"${CLI_COMMAND} ${command}" needs Localess ${minimum} or later, and this one is ${found}. Update Localess, or use an older @localess/cli.`;
}

/** The CLI version an endpoint asks for in a `426` answer (`details.minimumVersion`), or `undefined` for any other answer. */
export function requiredCliVersion(status: number, body: unknown): string | undefined {
  if (status !== 426 || !body || typeof body !== 'object') return undefined;
  const minimum = (body as { details?: { minimumVersion?: unknown } | null }).details?.minimumVersion;
  return typeof minimum === 'string' && SEMVER.test(minimum) ? minimum : undefined;
}

/** How to get from this CLI to one of version `required` or later. */
export function updateCliHint(required: string, cliVersion: string): string {
  return `This Localess needs @localess/cli ${required} or later. You have ${cliVersion}. Run: npm install --save-dev @localess/cli@${parseVersion(required).major}`;
}

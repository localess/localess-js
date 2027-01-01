# Contributing to @localess/cli

CLI tool built with Commander.js. Entry point: `src/index.ts` (shebang + `program.parseAsync`), which loads the `Command` tree from
`src/program.ts`. `program.ts` registers the six top-level commands (`login`, `logout`, `schema`, `translation`, `type`, `agents-md`) and
the `preAction`/`postAction` hooks that switch verbose mode on, name the running command for the version check (`src/platform-version.ts`;
the client applies it to every answer) and run the npm update check (`src/version-check.ts`). All commands live under `src/commands/`. The
published binary is `localess` (`bin` in `package.json`).

## Importing from `@localess/client` or `@localess/model`

**`src/models/index.ts` is the only file allowed to import from `@localess/client` directly.** It re-exports `LocalessApiError` from
`@localess/client` (a class, but consumed in type position via `catch`/`instanceof`, so it lives with the CLI's own models).
`@localess/model`'s types are outside that rule: any file imports `SchemaExport`, `SchemaField`, `Space`, `Translations`, and every other
domain type straight from `@localess/model`. `client.ts` (`localessCliClient`) does not use `localessClient(...)`: the CLI talks only to the
Management API (`/api/management/v1`, `Authorization: Bearer` with a Management token), which the CDN client doesn't cover, so it calls
`fetch` itself with retry and error formatting, and exposes
`getSpace`/`getSchemas`/`getPushLosses`/`getLeftOut`/`getDeprecations`/`pushSchemas`/`getTranslationKeys`/`getTranslationValues`/`createTranslationKeys`/`updateTranslationValues`/`deleteTranslationKeys`.
Every other file in this package imports what it needs from `./models` (or the correct relative path) instead. When a new file needs
something from `@localess/client` that `models` doesn't re-export yet, add it there. (CLAUDE.md rule 7 also names a **utils** module as a
sanctioned import site; in this package `src/utils.ts` holds only object and text helpers and imports nothing from `@localess/*` — there is
currently no third import point.)

## Utility Placement

Command-specific business-logic utilities (diffing, loading, emitting — not the client/model/schema import boundary above) are placed by
consumer count, checked at the point a new subcommand needs one:

1. **Subcommand-local** — used by exactly one subcommand: lives inside that subcommand's own folder,
   `commands/<group>/<subcommand>/<name>.ts` (+ co-located `<name>.test.ts`). E.g. `commands/schema/pull/emitter.ts`,
   `commands/type/generate/generator.ts`.
2. **Group-shared** — used by 2+ subcommands within the same command group: lives directly in the group folder, sibling to the subcommand
   folders, `commands/<group>/<name>.ts`. E.g. `commands/schema/diff-schemas.ts`, `loader.ts` (shared by `diff/`, `push/`, and/or
   `validate/`); `commands/translation/read-translations-file.ts` (shared by `diff/` and `push/`).
3. **Package-shared** — used across 2+ command groups, or cross-cutting infra: stays at `src/` root (`utils.ts`, `ask.ts`, `file.ts`,
   `http.ts`, `verbose.ts`, `errors.ts`, `color.ts`, `session.ts`, `client.ts`, `version-check.ts`, `platform-version.ts`, `models/`,
   `schema-lib.ts`). This tier is also where the `@localess/client`/`@localess/schema` import-boundary files live (see above) — no change to
   that rule. E.g. `diff-report.ts` (`printDiffReport` — the grouped/colored diff printer shared by `translation diff`/`push` and
   `schema diff`/`push`; it returns `{ created, updated, stale, drift }` so the caller decides the exit code).

Don't import a sibling subcommand's local utility across folders — promote it to the group folder first. If a group-shared utility later
gains a consumer in another group, promote it again to `src/` root.

## Importing from `@localess/schema`

**`src/schema-lib.ts` is the only file allowed to import from `@localess/schema` directly.** It re-exports the runtime functions
`toSchemaExport`/`validate` and the config/validation types (`LocalessSchemaConfig`, `ValidationIssue`, `ValidationResult`). The
`SchemaExport`/`SchemaField`/… export types live in `@localess/model`, and files import them from there (the former `src/models/schema.ts`
shim was removed); the CLI's own push request/response types live in `src/models/schema-push.ts`. Every other file imports from `schema-lib`
or `models`, never from `@localess/schema` directly. (The `'@localess/schema'` strings inside `pull/emitter.ts` are emitted into generated
files, not imports.)

### Schema command module map

`loader.ts` and `diff-schemas.ts` sit at the group level (not inside a subcommand folder) because 3 subcommands share them — see "Utility
Placement" above.

| File                   | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loader.ts`            | `isSchemaConfig` (structural check), `loadSchemaConfig` (jiti-loads a TS/JS entry file, finds the `defineConfig()` export)                                                                                                                                                                                                                                                                                                                                                                                                      |
| `diff-schemas.ts`      | `stableStringify` (sorted-key JSON), `isSchemaChanged` (the server's change detection: stored properties only, labels in any order), `schemaChanges` (what differs in one schema), `diffSchemas` (create/update/unchanged/stale classification), `reconcileSchemaDiff` (compares the pre-push diff with the server's `ids`; `stale` ones are skipped: a push never sends them), `printSchemaDiffMismatches`                                                                                                                     |
| `validate/index.ts`    | `schema validate` — no call to Localess, `--format text\|json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `pull/emitter.ts`      | `emitSchemaFiles` — deterministic TS-file generation from `SchemaExport[]` (kebab-case file names, `defineField(...)`-wrapped fields, cross-schema imports), `PULL_MARKER`, `isPulledFile`, `toKebabCase`                                                                                                                                                                                                                                                                                                                       |
| `pull/index.ts`        | `schema pull` — fetch, emit, marker-owned overwrite/delete, skip-and-warn on unmarked same-named files                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `diff/index.ts`        | `schema diff` — read-only, `printDiffReport`, what a push would lose (`push/losses.ts`), schemas not in the code (`push/left-out.ts`), what is deprecated, exit 1 on drift                                                                                                                                                                                                                                                                                                                                                      |
| `push/check.ts`        | `findPushProblems` — the server's checks, run before anything is sent                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `push/losses.ts`       | what the push takes off the website: the warning, `notAccepted`, `warnUndeprecated`                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `push/left-out.ts`     | the schemas that are not in the code: kept or deleted, and why                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `diff/deprecations.ts` | what still uses the deprecated schemas, fields and values                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `push/index.ts`        | `schema push` — validate → diff (`printDiffReport`) → `findPushProblems` (`push/check.ts`, the server's checks) → `getLeftOut()` and the schemas not in the code (`push/left-out.ts`) → nothing to send stops here → `getPushLosses()` and its warning (`push/losses.ts`) → `warnUndeprecated` → `--dry-run` stops here → asks when content would be lost → `chooseDeletions` (with `--delete-schemas-not-in-code`) → `pushSchemas()` → print the message and what is still there → reconcile and warn on prediction mismatches |
| `index.ts`             | `schemaCommand` — the parent `Command`, registers all four subcommands                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

The translation group mirrors this: `translation/diff-translations.ts` (`diffTranslations`), `translation/push/plan.ts` (what a push sends),
`translation/read-translations-file.ts` (`readTranslationsFile` and `flattenNested`, so `diff/` and `push/` read a file alike),
`translation/{pull,push,diff}/index.ts`, and `translation/index.ts` (`translationCommand`, with the legacy `translations` alias).
`type/index.ts` (`typeCommand`, alias `types`) has a single `generate/` subcommand whose codegen lives in `generate/generator.ts`.

### Adding a schema subcommand

Follow "Adding a Subcommand" below, but register on `schemaCommand` in `src/commands/schema/index.ts` instead of a translation-style parent.
Reuse `loadSchemaConfig`/`schema-lib`'s `validate`/`toSchemaExport` and `diffSchemas` rather than re-implementing config loading or diffing.

### Commander gotcha: testing a subcommand directly vs. through its parent

`Command.parseAsync(argv, { from: 'user' })` expects `argv` to be exactly the arguments **that command instance itself** consumes — it does
**not** expect its own name first, unless you're calling `parseAsync` on the **parent** that routes to it by name. Concretely:

```typescript
// WRONG — schemaValidateCommand is the leaf; 'validate' becomes an unexpected extra
// positional argument, corrupting `<entry>` and producing a confusing "Cannot find
// module" error from deep inside jiti (the actual entry path was silently discarded).
await schemaValidateCommand.parseAsync(['validate', entry], { from: 'user' });

// RIGHT — drive the parent, exactly like `type.test.ts` does with `typeCommand`.
await schemaCommand.parseAsync(['validate', entry], { from: 'user' });
```

The schema subcommand tests (`schema/validate/validate.test.ts`, `schema/push/push.test.ts`, `schema/diff/diff.test.ts`,
`schema/pull/pull.test.ts`) and `type/type.test.ts` drive the parent command, as does `translation/diff/diff.test.ts` (via
`translationCommand`). The other translation tests (`translation/{pull,push}/*.test.ts`) and `login/login.test.ts` instead call `parseAsync`
on the leaf command with only that command's own arguments (e.g.
`translationPushCommand.parseAsync(['en', '-p', 'file.json'], { from: 'user' })`). Either is fine — just never mix the two by passing the
subcommand's name to the leaf.

## Output and `--verbose`

**The rule: every connection and every file action has a verbose line.** It holds because only two modules reach the outside, and they write
those lines:

| Module       | Use it for                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `http.ts`    | `request(url, init, sends?)` — every network call, instead of `fetch`                                                      |
| `file.ts`    | `readFile`, `writeFile`, `createDir`, `listDir`, `deleteFile`, `ensureGitignore` — every file action, instead of `node:fs` |
| `verbose.ts` | `verbose(message)` — any other step worth a line (what was compared, planned, skipped); `VERBOSE_OPTION` for the option    |
| `errors.ts`  | `reportError(summary, error)` — in every `catch`: one line, the stack trace only in verbose mode                           |
| `color.ts`   | `chalk` for stdout, `chalkStderr` for stderr — instead of importing `chalk`, which ignores `NO_COLOR`                      |

`program.ts` switches verbose mode on before the command runs, so nothing needs to pass the option along. Three tests guard the rule:
`io-boundary.test.ts` (no other file uses `fetch`, `node:fs`, another HTTP module or a child process), `platform-version.matrix.test.ts`
(every command has `-v, --verbose`) and `verbose.rule.test.ts` (runs every command and checks each request and changed file against the log;
**a new command needs an entry in its `COMMANDS`**).

- stdout holds the command's result only; warnings, errors, boxes and verbose lines go to stderr.
- Never pass a token or the text of a translation to `verbose()`: names and counts only.
- Without `--verbose`, print the result, warnings and errors, not progress or the options received.

## Session / Credentials

Commands that need to talk to the Localess API must read the session first:

```typescript
import { CLI_COMMAND } from '../../cli-command';
import { getSession } from '../../session';

const session = await getSession();
if (!session.isLoggedIn) {
  console.error('Not logged in');
  console.error(`Please log in first: ${CLI_COMMAND} login`);
  process.exit(1);
}
// session.origin, session.space, session.token are available
```

`getSession()` checks environment variables (`LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN` — all three must be set) first, then
falls back to `.localess/credentials.json` in the current working directory (all of `origin`/`space`/`token` required; `{}` means logged
out). The returned session carries `method: 'env' | 'file'`, which `logout` uses to decide between clearing the file and telling the user to
unset the env vars.

Then build the API client through `localessCliClient` from `src/client.ts`:

```typescript
const client = localessCliClient({
  origin: session.origin,
  spaceId: session.space,
  token: session.token,
});
```

In `catch` blocks, call `reportError('Failed to …', error)`, then `process.exit(1)`. It prints nothing for a `LocalessApiError`: the client
has already printed a boxed error.

## Adding a New Top-Level Command

**1. Create `src/commands/<name>/index.ts`:**

```typescript
import { Command } from 'commander';

import { CLI_COMMAND } from '../../cli-command';
import { getSession } from '../../session';
import { VERBOSE_OPTION } from '../../verbose';

type MyCommandOptions = {
  flag?: string;
};

export const myCommand = new Command('my-command')
  .description('Short description of what this command does')
  .option('-f, --flag <value>', 'Description of the flag')
  .option(...VERBOSE_OPTION)
  .action(async (options: MyCommandOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error(`Please log in first: ${CLI_COMMAND} login`);
      process.exit(1);
    }
    // implementation
  });
```

**2. Wire into `src/program.ts`:**

```typescript
import { myCommand } from './commands/my-command';
// ...
program.addCommand(myCommand);
```

**3. Declare the minimum version of Localess it needs in `COMMAND_REQUIREMENTS` (`src/platform-version.ts`)**, keyed by the full command
path (`'my-command'`, or e.g. `'translation my-sub'` for a subcommand); use `null` if it never talks to the platform.
`platform-version.matrix.test.ts` walks the Commander tree and fails on a missing or stale entry — this applies to new subcommands too. Add
the command to `COMMANDS` in `verbose.rule.test.ts` as well.

## Adding a Subcommand

Group related operations under a parent command (e.g. `translation push`, `translation pull`). Subcommand-only helper functions go inside
the subcommand's own folder alongside `index.ts`; see "Utility Placement" above before reaching into a sibling subcommand's file.

**1. Create the subcommand folder, e.g. `src/commands/translation/my-sub/index.ts`:**

```typescript
import { Command } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { getSession } from '../../../session';
import { VERBOSE_OPTION } from '../../../verbose';

type MySubOptions = {
  path: string;
};

export const translationMySubCommand = new Command('my-sub')
  .description('Short description')
  .requiredOption('-p, --path <path>', 'Path to the file')
  .option(...VERBOSE_OPTION)
  .action(async (options: MySubOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error(`Please log in first: ${CLI_COMMAND} login`);
      process.exit(1);
    }
    // implementation
  });
```

**2. Register on the parent command in `src/commands/translation/index.ts`:**

```typescript
import { translationMySubCommand } from './my-sub';

export const translationCommand = new Command('translation')
  .alias('translations')
  .description('Manage translations')
  .addCommand(translationPushCommand)
  .addCommand(translationPullCommand)
  .addCommand(translationDiffCommand)
  .addCommand(translationMySubCommand); // add here
```

**3. Add `'translation my-sub'` to `COMMAND_REQUIREMENTS` in `src/platform-version.ts`** (see step 3 of "Adding a New Top-Level Command").

If the subcommand compares local vs. remote state, reuse `printDiffReport` from `src/diff-report.ts` (accept `-a, --all` to include
unchanged entries) so the output matches `translation diff`/`schema diff`, and exit `1` on drift when the command is read-only.

New top-level command groups (parent commands with no existing collection to join) should use a singular noun, matching
`schema`/`translation`/`type` — see "Adding a New Top-Level Command" above.

## Testing

Tests live co-located with the command file as `<name>.test.ts`. Use vitest.

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the session module before importing the command
vi.mock('../../session', () => ({
  getSession: vi.fn(),
}));

import { CLI_COMMAND } from '../../cli-command';
import { getSession } from '../../session';
import { myCommand } from './index';

describe('my-command', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exits with error when not logged in', async () => {
    vi.mocked(getSession).mockResolvedValue({ isLoggedIn: false });
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });

    // Leaf command: pass only its own arguments (see the Commander gotcha above).
    await expect(myCommand.parseAsync(['--flag', 'value'], { from: 'user' })).rejects.toThrow('exit');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
```

Also mock `../../client` (`localessCliClient: vi.fn()`) so no real network call is made, and `../../file` where the command reads or writes
files. Tests that exercise interactive prompts mock `@inquirer/prompts` (`confirm`/`input`/`password`).

Run tests:

```bash
npm test --workspace=@localess/cli
npm run build:cli && node --test e2e/cli.test.mts   # the built command against the mock Localess API, from the repo root
```

A new command, or a new call to the Management API, also gets a test in `e2e/cli.test.mts`, and its route in the mock
([`e2e/mock-server/management.mts`](../../e2e/mock-server/management.mts)).

## Build

```bash
npm run build:cli
# or from packages/cli/
npm run build
```

The build runs `npm run typecheck` (`tsc --noEmit`, tests included) first: vitest strips types, so a type error in a test would otherwise
pass unnoticed. Built with Vite in library mode (`vite.config.mts`, target `node24`, `formats: ['es']`). Output: `dist/index.mjs` (ESM only)
and no type declarations: the package is a `bin`, and its `exports` expose only `./package.json`, so `import '@localess/cli'` fails instead
of running a command. Node built-ins and all runtime dependencies (`@localess/*`, `@inquirer/prompts`, `commander`, `chalk`, `jiti`, `zod`)
are marked external. A small plugin `chmod`s the emitted file to `0o755` so the `bin` entry is executable. `@localess/model` and
`@localess/schema` must be built first (`npm run build:model`, `npm run build:schema`) before running this package's tests.

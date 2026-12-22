# @localess/cli — contributor notes

Command-line interface for the Localess headless CMS: authentication, translation sync, TypeScript type generation, schema pull/diff/push,
and `agents-md`. Requires Node.js >= 24.15.0.

**The user-facing reference is not here.** It ships inside the npm package and lives in [`packages/cli/docs/`](../packages/cli/docs),
indexed by [`packages/cli/AGENTS.md`](../packages/cli/AGENTS.md) (ADR 014). Change the command docs there, not in this file, so there is one
copy:

| Topic                                                                                                                                             | File                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Install, the Management token, `login` / `logout`, credentials, the platform and update checks, output and `--verbose`, API errors, files written | [`setup.md`](../packages/cli/docs/setup.md)               |
| `translation push`, `pull`, `diff`, update strategies, file formats, sync directions                                                              | [`translations.md`](../packages/cli/docs/translations.md) |
| `type generate` and the generated file                                                                                                            | [`types.md`](../packages/cli/docs/types.md)               |
| `schema validate`, `pull`, `diff`, `push`                                                                                                         | [`schemas.md`](../packages/cli/docs/schemas.md)           |
| CI recipes, drift gates, the local workflow                                                                                                       | [`ci.md`](../packages/cli/docs/ci.md)                     |
| `agents-md`                                                                                                                                       | [`agents-md.md`](../packages/cli/docs/agents-md.md)       |

`node scripts/verify-agent-docs.mjs cli` (after `npm run build:cli`) fails when a link or anchor breaks, a doc file is missing from the
index, or the inlined part of `AGENTS.md` goes over 4096 bytes. How to add a command, the I/O boundary (`src/file.ts`, `src/http.ts`) and
the `--verbose` rule are in [`packages/cli/CONTRIBUTING.md`](../packages/cli/CONTRIBUTING.md).

`e2e/cli.test.mts` (`npm run test:e2e`) runs the built command end to end against the mock's Management API, which refuses a push by the
platform's own rules ([e2e/README.md](../e2e/README.md#the-management-api)). It also checks that `schema push` finds a refusal before
sending, in the platform's words, and that `validate()` refuses what the platform refuses: extend it when a rule is added on either side.

## Platform compatibility matrix

Every command declares the minimum platform version it needs in `COMMAND_REQUIREMENTS` (`src/platform-version.ts`); `null` means it makes no
platform call and the check is skipped.

| Command            | Minimum platform           |
| ------------------ | -------------------------- |
| `agents-md`        | — (reads local files only) |
| `login`            | — (no platform call)       |
| `logout`           | — (no platform call)       |
| `schema validate`  | — (reads local files only) |
| `schema pull`      | 5.0.0                      |
| `schema diff`      | 5.0.0                      |
| `schema push`      | 5.0.0                      |
| `translation pull` | 5.0.0                      |
| `translation push` | 5.0.0                      |
| `translation diff` | 5.0.0                      |
| `type generate`    | 5.0.0                      |

Entries are minimums, not ranges: a _future_ platform that breaks a command can't be predicted from the CLI, so that direction is covered by
the major-match rule instead. `platform-version.matrix.test.ts` walks the command tree and fails on a missing or stale entry, and checks the
list of exempt commands, so adding a command forces a deliberate choice. `verbose.rule.test.ts` runs every command with and without `-v` and
needs an entry (and any fixture) for a new one.

The version file the check reads (`<origin>/assets/version.json`) is emitted by the platform's web build and served by the Localess server,
so every normally deployed instance has it; an API-only deployment does not, and the check reports "unknown" and proceeds.

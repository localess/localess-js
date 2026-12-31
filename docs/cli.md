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

Localess sends its version on every Management API answer, `X-Localess-Version`, errors included. `client.ts` compares it in every answer
with the running command's minimum in `COMMAND_REQUIREMENTS` (`src/platform-version.ts`; `program.ts` names the command) and throws when
Localess is older. `null` means the command makes no call to Localess. A command must read before it writes, so that an old Localess stops
it in time.

| Command            | Minimum platform           |
| ------------------ | -------------------------- |
| `agents-md`        | — (reads local files only) |
| `login`            | 5.0.0                      |
| `logout`           | — (no platform call)       |
| `schema validate`  | — (reads local files only) |
| `schema pull`      | 5.0.0                      |
| `schema diff`      | 5.0.0                      |
| `schema push`      | 5.0.0                      |
| `translation pull` | 5.0.0                      |
| `translation push` | 5.0.0                      |
| `translation diff` | 5.0.0                      |
| `type generate`    | 5.0.0                      |

Entries are minimums, not ranges: a newer Localess is accepted, a newer major included, because what `/api/management/v1` answers stays
compatible. `schema push` works with 5.0.0, and asks `POST /schemas/losses` (5.4.0) what a push takes off the website: a `404` there means
an older Localess, which also drops `deprecated`, so the push then stops if the code uses it. `schema diff` asks `GET /schemas/deprecated`
(5.4.0) what still uses what is deprecated, and leaves that out on a `404`. `npm run test:platform` runs both against a real 5.3.0 too. An
endpoint that can't serve an older CLI any more answers it `426`, with `details: { agent, minimumVersion }` (`requiredCliVersion`); no
endpoint does yet. The contract is in the platform's `docs/v1-api.md`, "Versions", and the mock server's `minimumCliVersion` answers by it.
`platform-version.matrix.test.ts` walks the command tree and fails on a missing or stale entry, and checks the list of exempt commands, so
adding a command forces a deliberate choice. `verbose.rule.test.ts` runs every command with and without `-v` and needs an entry (and any
fixture) for a new one.

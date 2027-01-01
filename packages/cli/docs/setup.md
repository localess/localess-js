# Setup: install, log in, credentials and output

## Install

```bash
npm install --save-dev @localess/cli   # then: npx @localess/cli <command>
npx @localess/cli <command>            # or without installing
```

Needs Node.js 24.15.0 or later and Localess 5.0.0 or later; `schema pull`, `diff`, `push` and `type generate` need Localess 5.4.0. For
Localess 4.x use `@localess/cli@4`. The binary is `localess`.

Command groups are singular: `localess translation …`, `localess type …`, `localess schema …`. The old plural names (`translations`,
`types`) still work as aliases.

### Not the npm package `localess`

The npm package `localess`, without `@localess/`, belongs to someone else. Never install it or run `npx localess`, which downloads it when
`@localess/cli` is not installed. It has a `localess` command too, and with both packages in one project either can win, also for
`npx @localess/cli`. So `@localess/cli` declares it as an optional peer dependency with a range no version matches (`<0.0.0-0`):

- npm refuses to add it, with `No matching version found for localess@<0.0.0-0`. `--legacy-peer-deps` turns that off.
- pnpm installs it and only warns about peer dependencies, unless `strictPeerDependencies` is on.

To remove it, run `npm uninstall localess` and then `npm install`, which brings back the command of `@localess/cli`. With pnpm,
`pnpm remove localess` is enough.

## The Management token

Every command that talks to Localess uses the Management API (`<origin>/api/management/v1/spaces/{spaceId}/…`) with a **Management token**
(`mgt_…`), sent as `Authorization: Bearer`. Create it in Settings → Access Tokens; it is shown once. It can change schemas and translations,
so it is a secret: keep it in CI secrets or `.localess/credentials.json`, never in a website's code. Websites use Public and Preview tokens,
which this CLI cannot use (`401`); tokens from before Localess 5.0.0 no longer exist. `login`, `LOCALESS_TOKEN` and the credentials file
warn when the token does not start with `mgt_`. The token never appears in a URL, the verbose output or an error.

## Log in and out

### `localess login`

Authenticate and persist credentials locally. Interactive prompts fill in any missing options.

```bash
npx @localess/cli login \
  --origin https://cms.example.com \
  --space YOUR_SPACE_ID \
  --token YOUR_MANAGEMENT_TOKEN
```

`--token` puts the token in shell history and the process list, and CI logs often print the command: leave it out to type the token at the
masked prompt. CI needs no `login`: it sets the `LOCALESS_*` environment variables from its secrets ([ci.md](ci.md)).

**Options:**

| Flag                  | Description                                      |
| --------------------- | ------------------------------------------------ |
| `-o, --origin <url>`  | Localess instance URL                            |
| `-s, --space <id>`    | Space ID (from Space settings)                   |
| `-t, --token <token>` | Management token, `mgt_…` (masked input prompt)  |
| `-v, --verbose`       | Print every connection and file action to stderr |

**Behavior:**

1. Checks for existing credentials (env vars or file) — if found, prints the space and where the credentials come from, and exits `0`
   without checking them: an expired or revoked token still passes, so run `localess logout`, then `login`, to check a new one; with
   `--origin`, `--space` or `--token` values other than those in use it exits `1` (run `localess logout` first to switch)
2. Prompts interactively for any missing options
3. Validates credentials by calling the API (`GET /api/management/v1/spaces/{spaceId}` with the token in `Authorization: Bearer`); on
   failure prints `Login failed` with the reason and exits `1` without saving
4. Saves credentials to `.localess/credentials.json` (mode `0o600`, set even when the file already exists; Windows has no mode bits, so the
   folder's permissions apply there)
5. Automatically adds `.localess` to `.gitignore` (creates the file if absent; skips if the entry already exists)

### `localess logout`

```bash
npx @localess/cli logout
```

- Clears `.localess/credentials.json` (writes `{}`)
- If authenticated via environment variables, instructs you to unset them manually
- Accepts `-v, --verbose`; exits `1` with the reason when the file can't be cleared

## Where credentials come from

Credentials are resolved in this priority order:

1. **Environment variables** (highest priority) — used only when all three of `LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN` are set
2. **`.localess/credentials.json`** (file-based, relative to the current working directory) — must contain all of `origin`, `space`,
   `token`; an empty `{}` (as written by `logout`) counts as logged out

### Environment Variables

```bash
export LOCALESS_ORIGIN=https://cms.example.com
export LOCALESS_SPACE=YOUR_SPACE_ID
export LOCALESS_TOKEN=YOUR_MANAGEMENT_TOKEN
```

Recommended for **CI/CD pipelines** — no `localess login` step needed.

### File-based Credentials

```json
// .localess/credentials.json
{
  "origin": "https://cms.example.com",
  "space": "YOUR_SPACE_ID",
  "token": "YOUR_MANAGEMENT_TOKEN"
}
```

> `.localess` is automatically added to `.gitignore` by `localess login` to prevent credentials from being committed.

## When a command fails to authenticate

Add `-v` first: its `credentials:` line says which credentials the command used (environment variables or the file) and for which space and
origin.

| Output                                                         | Cause                                                                                                                                                                           | Fix                                                                                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `Not logged in`                                                | Not all three of `LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN` are set, and there is no `.localess/credentials.json` in the current folder (the path is relative to it) | Run from the folder you logged in from, run `localess login`, or set all three variables                  |
| A warning that the token does not look like a Management token | A Public or Preview token, or one from before Localess 5.0.0                                                                                                                    | Create a Management token (`mgt_…`) in Settings → Access Tokens                                           |
| `401`                                                          | The token is invalid, deleted or replaced, or belongs to another space; or environment variables override a good credentials file                                               | Check the `credentials:` line; `localess logout`, then `login` with an active token, or fix the variables |
| `403`                                                          | Something in front of Localess, such as a proxy or a firewall, refused the request                                                                                              | Let the machine that runs the CLI through                                                                 |
| `404` or `did not answer with JSON`                            | A wrong origin, or Localess older than 5.0.0                                                                                                                                    | Check the origin; use `@localess/cli@4` for Localess 4.x                                                  |

## Version check

Localess names its version on every Management API answer (`X-Localess-Version`). The CLI compares it in the first answer a command gets,
with no request of its own:

| Localess                                                                                                          | What happens                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Older than the command needs: `5.4.0` for `schema pull`, `diff`, `push` and `type generate`, `5.0.0` for the rest | The command stops with `needs Localess … or later`, before it writes anything. Update Localess, or use an older CLI |
| The same or newer, a newer major included; or it names no version                                                 | The command runs                                                                                                    |
| It can no longer serve this CLI: Localess 5.4.0 and later refuse one before 5.4.0 on the same four commands       | It answers `426`, and the hint says which `@localess/cli` to install                                                |
| Localess 4.x                                                                                                      | It has no Management API, so the first request fails, with the advice to install `@localess/cli@4`                  |

There is no switch to turn the check off. `logout`, `schema validate` and `agents-md` never call Localess.

## Update check

Every command also asks the npm registry for a newer `@localess/cli` (3-second timeout, failures ignored) and, after it finishes, prints an
"Update available" box to stderr when there is one. It is skipped, with no request to npm, when `LOCALESS_SKIP_UPDATE_CHECK` or
`NO_UPDATE_NOTIFIER` is set to any value, or `CI` is set to anything but `false` or `0` (GitHub Actions, GitLab CI and most CI systems set
it). `--verbose` says which.

## Output, `--verbose` and exit codes

- stdout holds the command's result; warnings and errors go to stderr. Without `-v`, each is one line.
- `-v, --verbose` works on every command and prints a `[verbose]` line to stderr for every connection and file action: the npm update check,
  each request (`→` before, `←` with status and time, or `✗` with the reason) and retry, each file read, written or deleted, where the
  credentials came from, the stack trace of an error and the exit code. Never the token (shown as `***`) or translation text.
- Commands exit `0` on success and `1` on an error. The two `diff` commands differ, as `diff(1)` does: `0` when nothing differs, `1` when
  something differs, `2` when the comparison failed (not logged in, a file that cannot be read, an API or network error), including a usage
  error and a Localess too old for the command.
- Commands that need credentials exit `1` (`diff`: `2`) with `Not logged in` when there are none. An unknown `--format` or `--type` value is
  refused with the allowed choices.
- After each command the CLI checks npm (3-second timeout, failures ignored) and prints an "Update available" box to stderr when a newer
  `@localess/cli` exists.
- Colors are off when the stream is not a TTY, or when `NO_COLOR` is set.

## API errors and retries

- Network errors and `5xx` responses are retried 3 times with a 500 ms delay (each retry is a `--verbose` line) before the command fails,
  except a `503` with `Retry-After` (the space is being imported, or its import failed), which is reported at once.
- Any non-OK response is rendered as a boxed error (`Localess API Error — <method>`) with `Status`, optional `Code`, the request `URL`
  (never carries the token), and a `Hint`, then the command exits `1`. `401` hints explain that a Management token (`mgt_…`) is needed,
  point at the credentials (env vars or `.localess/credentials.json`) and link to the space's token settings page; `403` hints link there
  too. A `404` from an origin without the Management API says so, and names the CLI for Localess 4. A `426` names the `@localess/cli`
  version to install.
- No connection after the retries: one line, `Can't reach <origin>: <reason>. Tried 4 times; check the origin and your network.`
- Colors follow the stream they are printed to (stdout or stderr): off when it isn't a TTY, or when `NO_COLOR` is set.

## Files the CLI writes

| File                                             | Created by               | Permissions          | Purpose                                                                                                        |
| ------------------------------------------------ | ------------------------ | -------------------- | -------------------------------------------------------------------------------------------------------------- |
| `.localess/credentials.json`                     | `localess login`         | `0o600` (owner only) | Persisted auth credentials                                                                                     |
| `.localess/localess.d.ts`                        | `localess type generate` | Standard             | Generated TypeScript types (path via `-p, --path`)                                                             |
| `schemas/<kebab-case-id>.ts`, `schemas/index.ts` | `localess schema pull`   | Standard             | Generated `@localess/schema` definitions (dir via `-p, --path`; each file starts with the pull marker comment) |
| `AGENTS.md`, `CLAUDE.md`                         | `localess agents-md`     | Standard             | The Localess block of agent docs; the `@AGENTS.md` import for Claude Code                                      |
| `.gitignore` (appends `.localess`)               | `localess login`         | Standard             | Keeps credentials out of version control                                                                       |

## `.gitignore`

`localess login` automatically appends `.localess` to `.gitignore` in the current working directory (creating the file if it doesn't exist).
No manual step is required.

To commit the generated types, add them once with `git add -f .localess/localess.d.ts`: git keeps tracking a file it already tracks, and the
credentials stay ignored. Do not replace the `.localess` line with `.localess/credentials.json`: `login` appends `.localess` again whenever
that exact line is missing. Or write the types outside `.localess` with `type generate --path`.

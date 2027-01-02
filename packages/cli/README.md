<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="logo">
<br/>
<br/>

---

# Localess CLI

The `@localess/cli` package is the official command-line interface for the [Localess](https://localess.app) headless CMS platform. It
provides commands to authenticate with your Localess instance, synchronize translations, generate TypeScript type definitions, and sync
code-defined schemas with your space.

## Requirements

- Node.js >= 24.15.0
- Localess 5.0.0 or later; 5.4.0 or later for `schema pull`, `schema diff`, `schema push` and `type generate`

Upgrading from 4.x? Follow the [upgrade guide](https://github.com/localess/localess-js/blob/main/UPGRADING.md).

## Installation

```bash
# Install as a project dev dependency (recommended)
npm install @localess/cli -D

# Or install globally
npm install @localess/cli -g
```

---

## Features

- 🔐 **Authentication** — Secure credential storage for CLI and CI/CD environments
- 🌐 **Translations** — Push, pull, and diff translation files against your Localess space
- 🛡️ **Type Generation** — Generate TypeScript type definitions from your Localess content schemas for end-to-end type safety
- 🧬 **Schema Sync** — Define schemas in code and pull, diff, and push them against your Localess space

---

## Authentication

### `localess login`

Authenticate with your Localess instance. The CLI needs a **Management token** (`mgt_…`, created in Settings → Access Tokens and shown only
once). Public and Preview tokens are for websites and don't work with the CLI; tokens from before Localess 5.0.0 no longer exist, so create
a new one. `login` (and any command reading `LOCALESS_TOKEN` or the credentials file) warns when the token doesn't start with `mgt_`.
Credentials are validated immediately and stored securely in `.localess/credentials.json` with restricted file permissions (`0600`).

```bash
npx @localess/cli login --origin <origin> --space <space_id> --token <management_token>
```

If any option is omitted, the CLI will interactively prompt for the missing values. Credentials are validated with a
`GET /api/management/v1/spaces/{spaceId}` call before being saved, and `.localess` is appended to `.gitignore` automatically (the file is
created if absent; the entry is skipped if already present). If a session already exists (env vars or file), `login` prints the space and
where the credentials come from, and exits; with `--origin`, `--space` or `--token` values other than those in use it exits `1` (run
`localess logout` first to switch).

**Options:**

| Flag                    | Description                                              |
| ----------------------- | -------------------------------------------------------- |
| `-o, --origin <origin>` | Localess instance URL (e.g., `https://cms.example.com`)  |
| `-s, --space <space>`   | Space ID (found in Localess Space settings)              |
| `-t, --token <token>`   | Management token, `mgt_…` (input is masked for security) |
| `-v, --verbose`         | Print every connection and file action to stderr         |

**Examples:**

```bash
# Interactive login (prompts for any missing values)
npx @localess/cli login

# Non-interactive login
npx @localess/cli login --origin https://cms.example.com --space MY_SPACE_ID --token MY_MANAGEMENT_TOKEN
```

> A token given as `--token` lands in your shell history and in the process list, and CI logs often print the command. Leave `--token` out
> to type it at the masked prompt. In CI, don't run `login`: set the environment variables below from your CI secrets.

#### Authentication via Environment Variables

For CI/CD pipelines, you can provide credentials through environment variables instead of running `localess login`. The CLI automatically
reads these variables and skips the file-based credentials. All three must be set — if any is missing, the CLI falls back to
`.localess/credentials.json` in the current working directory:

```bash
export LOCALESS_ORIGIN=https://cms.example.com
export LOCALESS_SPACE=MY_SPACE_ID
export LOCALESS_TOKEN=MY_MANAGEMENT_TOKEN

npx @localess/cli translation pull en --path ./public/locales/en.json
```

| Variable          | Description                |
| ----------------- | -------------------------- |
| `LOCALESS_ORIGIN` | Localess instance URL      |
| `LOCALESS_SPACE`  | Space ID                   |
| `LOCALESS_TOKEN`  | Management token (`mgt_…`) |

---

### `localess logout`

Clear stored credentials from `.localess/credentials.json` (the file is overwritten with `{}`).

```bash
npx @localess/cli logout
```

> If you authenticated via environment variables, those must be unset manually — `logout` only affects file-based credentials.

---

## Translations Management

> `localess translation` was previously `localess translations`, and `localess type` was `localess types`. The old plural names still work
> as aliases for backward compatibility.

> **A push does not change your site.** These commands read and write the stored translations; a site reads the published ones. After a
> push, click **Publish** on the space's Translations page.

### `localess translation push <locale>`

Compare a local JSON translation file with what Localess stores, then send one kind of change. The CLI reads the space's keys (and, for
`update-existing`, the locale's stored values), works out which keys the selected `--type` acts on, and sends only those to the Management
API, which answers `{ message, keys, skipped }`: `keys` were written, `skipped` were sent but not written because Localess changed since the
read (a key someone else created meanwhile, a value already equal). Output: the server's message such as `1 key created`, the keys as
`+`/`~`/`-` lines, and any skipped keys; `No translations to add for locale "en".` when there is nothing to do. It does not print a full
diff; use `translation diff` for that.

`update-existing` and `delete-missing-key` list the keys and prompt for confirmation (skip it with `-y, --yes`); declining prints `Aborted.`
and exits `1`. Without a terminal to answer in, as in CI or with the input in a pipe, they stop at once and exit `1`: use `--yes`.
`add-missing` never prompts since it only adds. `--dry-run` prints what would change and sends nothing.

Before any request the CLI refuses, naming what it found: a file that is not a JSON object; an empty or non-string value (Localess stores
neither, and no strategy clears a value; in a `nested` file too, where a number or `null` is not turned into text); a value over 10,000
characters; and for `delete-missing-key` a file with no keys, which would delete every key, `--yes` or not.

Then it reads the space: a `<locale>` the space doesn't have is refused with exit `1`, naming the space's locales, whatever the `--type`,
with `--dry-run` too and even when there is nothing to change. `delete-missing-key` also stops when Localess doesn't send the space's
default locale.

Once it knows the change, and before it sends any of it, it refuses: for `add-missing`, new keys outside the key rule (a letter first, then
letters, digits, `-`, `_` or `.`, ending in a letter or digit, at most 150 characters); a change over 5 MB or of more than 99,998 keys,
Localess's limits for one request (push the file in parts).

```bash
npx @localess/cli translation push <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                                 |
| ---------- | ------------------------------------------- |
| `<locale>` | A locale of the space (e.g., `en`, `pt-BR`) |

**Options:**

| Flag                    | Default       | Description                                                                |
| ----------------------- | ------------- | -------------------------------------------------------------------------- |
| `-p, --path <path>`     | _(required)_  | Path to the JSON translations file                                         |
| `-f, --format <format>` | `flat`        | File format: `flat` or `nested`                                            |
| `-t, --type <type>`     | `add-missing` | Update strategy: `add-missing`, `update-existing` or `delete-missing-key`  |
| `--dry-run`             | `false`       | Print what would change and send nothing (no confirmation prompt)          |
| `-y, --yes`             | `false`       | Skip the confirmation prompt of `update-existing` and `delete-missing-key` |
| `-v, --verbose`         | `false`       | Print every connection and file action to stderr                           |

**Update Strategies:**

| Type                 | Description                                                                                                                                                                                                                                                                                                                                    | Confirmation                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `add-missing`        | Creates the keys of the file that Localess does not have, with their `<locale>` value. A key Localess has is left alone, even without a `<locale>` value (`update-existing` fills those)                                                                                                                                                       | Never — safe for unattended CI                          |
| `update-existing`    | Sets `<locale>`'s value of the keys Localess has, where it differs or is missing — **overwrites any edits made in Localess since your last pull**. A file pulled with CLI 4.x or from the CDN API holds the default locale's text where `<locale>` had none: pull it again before pushing it, or that text is saved as `<locale>` translations | Prompted (unless `-y`/`--dry-run`, or nothing differs)  |
| `delete-missing-key` | Deletes the keys Localess has that the file lacks, **in every locale**. Runs only with the space's default locale; any other locale is refused, naming the default. Keys a pulled file never has are listed and kept: those with no default-locale value and, with `-f nested`, a parent key such as `button` beside `button.save`             | Prompted (unless `-y`/`--dry-run`, or nothing is stale) |

**File Formats:**

- **`flat`** — A flat JSON object where keys may use dot notation:

  ```json
  {
    "common.submit": "Submit",
    "nav.home": "Home"
  }
  ```

- **`nested`** — A nested JSON object that is automatically flattened before uploading:
  ```json
  {
    "common": { "submit": "Submit" },
    "nav": { "home": "Home" }
  }
  ```

**Examples:**

```bash
# Push English translations (add missing keys only)
npx @localess/cli translation push en --path ./locales/en.json

# Push with update-existing strategy (prompts for confirmation)
npx @localess/cli translation push en --path ./locales/en.json --type update-existing

# Same, but skip the confirmation prompt (e.g. scripted/CI use)
npx @localess/cli translation push en --path ./locales/en.json --type update-existing --yes

# Delete keys absent from the default locale's file, in every locale (prompts for confirmation)
npx @localess/cli translation push en --path ./locales/en.json --type delete-missing-key

# Print what would change, send nothing
npx @localess/cli translation push en --path ./locales/en.json --dry-run

# Push nested-format translations
npx @localess/cli translation push de --path ./locales/de.json --format nested
```

---

### `localess translation pull <locale>`

Pull the translations stored in your Localess space for one locale and save them to a local file. Only the values stored for that locale are
written: a key without a value in it is left out (Localess's CDN API, which sites read, fills such gaps from the default locale). Keys are
sorted alphabetically (recursively for `nested`) so the output is stable across runs and diff-friendly in git. In `nested`, a key that is
also the parent of other keys (`button` beside `button.save`) keeps its child keys; its own value is left out and listed in a warning. Use
`flat` to keep every key.

```bash
npx @localess/cli translation pull <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                                 |
| ---------- | ------------------------------------------- |
| `<locale>` | A locale of the space (e.g., `en`, `pt-BR`) |

**Options:**

| Flag                    | Default      | Description                                      |
| ----------------------- | ------------ | ------------------------------------------------ |
| `-p, --path <path>`     | _(required)_ | Output file path                                 |
| `-f, --format <format>` | `flat`       | File format: `flat` or `nested`                  |
| `-v, --verbose`         | `false`      | Print every connection and file action to stderr |

**Examples:**

```bash
# Pull English translations as flat JSON
npx @localess/cli translation pull en --path ./locales/en.json

# Pull German translations as nested JSON
npx @localess/cli translation pull de --path ./locales/de.json --format nested
```

---

### `localess translation diff <locale>`

Read-only comparison between a local translations file and the values stored in your Localess space for the locale (what `push` acts on).
Groups keys into `Only in file`/`Different`/`Only in Localess` sections (color-coded, git-diff style `+`/`~`/`-` symbols); unchanged keys
collapse into a single count by default so drift stays visible even with thousands of translations. Exits `1` if anything differs, `0` when
everything is unchanged, and `2` when the comparison failed (not logged in, a file that cannot be read, an API or network error): a
scheduled check for edits made in the app. On pull requests, use `push --dry-run`, which fails only on what Localess would refuse. Does not
modify anything — use `push` to apply changes.

```bash
npx @localess/cli translation diff <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                                 |
| ---------- | ------------------------------------------- |
| `<locale>` | A locale of the space (e.g., `en`, `pt-BR`) |

**Options:**

| Flag                    | Default      | Description                                      |
| ----------------------- | ------------ | ------------------------------------------------ |
| `-p, --path <path>`     | _(required)_ | Path to the local translations file              |
| `-f, --format <format>` | `flat`       | File format: `flat` or `nested`                  |
| `-a, --all`             | `false`      | Also print unchanged keys                        |
| `-v, --verbose`         | `false`      | Print every connection and file action to stderr |

**Examples:**

```bash
# Compare a local file against the space (exits 1 on drift)
npx @localess/cli translation diff en --path ./locales/en.json

# Also list unchanged keys
npx @localess/cli translation diff en --path ./locales/en.json --all

# Scheduled drift check: changes made in the app (not a pull-request check)
- run: npx @localess/cli translation diff en --path ./locales/en.json
```

A locale the space doesn't have is refused (Localess answers `400`).

### Syncing translations

The translation commands are stateless building blocks: each has a fixed direction, and you choose the direction per locale and per step.

`pull` and `diff` read the values Localess stores for the locale, with no fallback filling, the same values `push` compares against.

- `pull` replaces the file with Localess's version — Localess wins.
- `push --type …` applies one operation from the file — the file wins: `add-missing`, `update-existing`, `delete-missing-key` (every locale,
  default locale only).
- `diff` shows `Only in file` / `Different` / `Only in Localess` against the stored values and exits 1 on drift.

Typical setups:

- **Code owns everything:** `push --type add-missing` and `update-existing` per locale; `push --dry-run` on pull requests, `diff` on a
  schedule.
- **Localess owns everything:** `pull` per locale at build time; translators edit in Localess.
- **Code owns keys and the source language, translators own the rest:** `push en --type add-missing` / `update-existing` /
  `delete-missing-key` from the source file; `pull <locale>` for the other locales.

---

## TypeScript Type Generation

### `localess type generate`

Fetch your space's schema definitions from Localess and generate TypeScript type definitions. The output file provides full type safety when
working with Localess content in your TypeScript projects: one object `type` per `root`/`node` schema (with `_id` and a literal `_schema`
discriminator), a string-literal union per `enum` schema, the
`LocalessContentAsset`/`LocalessContentLink`/`LocalessContentReference`/`LocalessContentRichText` helper types, and a `LocalessContentData`
union of all `root` schemas. What is `deprecated` in Localess has a `@deprecated` tag with its message, which code editors show.

```bash
npx @localess/cli type generate [--path <output_path>]
```

**Options:**

| Flag                | Default                   | Description                                             |
| ------------------- | ------------------------- | ------------------------------------------------------- |
| `-p, --path <path>` | `.localess/localess.d.ts` | Path to write the generated TypeScript definitions file |
| `-v, --verbose`     | `false`                   | Print every connection and file action to stderr        |

> **Note:** Needs a Management token (`mgt_…`), like every CLI command that talks to Localess.

**Example:**

```bash
# Generate types to the default location
npx @localess/cli type generate

# Generate types to a custom path
npx @localess/cli type generate --path src/types/localess.d.ts
```

**Using generated types:**

```ts
import type { Page, HeroBlock } from './.localess/localess';
import { client } from './localess'; // your localessClient()

const content = await client.getContentBySlug<Page>('home', { locale: 'en' });
// content.data is now fully typed as Page
```

---

## Schema Commands

Define Localess schemas in TypeScript with
[`@localess/schema`](https://github.com/localess/localess-js/blob/main/packages/schema/docs/defining.md)
(`defineSchema`/`defineEnum`/`defineConfig`) and sync them bidirectionally with your Localess space. Entry-file convention: a TS/JS file
exporting the result of `defineConfig()` — by convention `schemas/index.ts`, but any path works.

> **Prerequisite:** A Management token (`mgt_…`), like every CLI command that talks to Localess.

### `localess schema validate <entry>`

No login, and no call to Localess (only the npm update check). Runs `@localess/schema`'s `validate()` against the entry's config and prints
each issue (`ERROR`/`WARNING`, code, path, message). Exits `1` when any error-severity issue is present; `0` otherwise (warnings alone don't
fail).

```bash
npx @localess/cli schema validate ./schemas/index.ts
npx @localess/cli schema validate ./schemas/index.ts --format json   # machine-readable, for CI
```

### `localess schema pull [--path <dir>] [--print-width <n>] [--ts-extensions]`

Fetches the space's schemas and (re)generates one TypeScript definition file per schema (kebab-case file name, e.g. `HeroBlock` →
`hero-block.ts`) plus `index.ts` (a `defineConfig()` call) into `--path` (default `schemas`). Repeatable and safe to re-run — only ever
overwrites/deletes files it previously generated (marked with a header comment); a same-named hand-written file without that marker is
skipped and reported, and never overwritten.

```bash
npx @localess/cli schema pull
npx @localess/cli schema pull --path src/schemas
npx @localess/cli schema pull --print-width 100   # match your own .prettierrc printWidth
npx @localess/cli schema pull --ts-extensions     # import './button.ts' instead of './button'
```

- Every field is emitted wrapped in `defineField(...)` (imported from `@localess/schema` alongside `defineSchema`), not as a bare object
  literal, so hand-edits to a pulled file still get `defineField`'s excess-property checking. Schemas with no fields import only
  `defineSchema`; `enum` schemas use `defineEnum`.
- Cross-schema references (`option`/`options` `source`, `schema`/`schemas` `schemas`) that point at another pulled schema become
  `import { X } from './x'` statements and by-value refs; ids not present in the pulled set stay plain strings.
- A `defineField(...)` call wraps to one property per line once it would exceed `--print-width` columns (a positive whole number, default
  `80`, Prettier's default; anything else exits `1` before any request) — set it to match your project's `printWidth`.
- Output is deterministic — the same server state (and the same options) produces byte-identical files.
- The files import each other without an ending (`'./button'`), which every bundler and TypeScript's `bundler` module resolution accept. Use
  `--ts-extensions` when TypeScript uses `moduleResolution: "nodenext"` or when Node.js runs the files directly, with a TypeScript setting
  that accepts the ending ([schemas.md](./docs/schemas.md#imports-between-the-files)).

### `localess schema diff <entry>`

Read-only comparison between the entry's code-defined schemas and the space — same grouped/colored report layout as `translation diff`, with
the same section names: `Only in code`, `Different`, `Only in Localess` (unchanged schemas collapsed into a count by default). Under a
schema that differs it lists the settings, fields and enum values that do, and marks those that take content off the website. It also runs
the checks `schema push` runs before sending (type change, field rules) and prints any under `Localess would refuse a push:`, exiting `1`.
It names what still uses each schema that is not in the code, and ends with what still uses whatever is `deprecated` in the space. Exits `1`
if anything differs (`Only in Localess` schemas included) or a push would be refused, `0` when everything is unchanged, and `2` when the
comparison failed (not logged in, a file that cannot be read, an API or network error): a scheduled check for changes made in the app. On
pull requests, use `schema validate` and `schema push --dry-run`.

```bash
npx @localess/cli schema diff ./schemas/index.ts
npx @localess/cli schema diff ./schemas/index.ts --all   # also list unchanged schemas
```

### `localess schema push <entry> [--dry-run] [--accept-data-loss] [--delete-schemas-not-in-code] [-a|--all]`

Validates, diffs, checks, then pushes the entry's schemas to the space. The push **creates and updates**, and deletes only what you ask it
to. The pre-push diff uses the same grouped/colored report as `schema diff` (`-a, --all` to also list unchanged schemas).

```bash
npx @localess/cli schema push ./schemas/index.ts --dry-run   # preview only, nothing sent
npx @localess/cli schema push ./schemas/index.ts             # create and update; schemas only in Localess are kept
```

- Aborts (exit `1`) without pushing if `validate()` reports any error (warnings are printed but don't block).
- Schemas in Localess but absent from code are kept, and a warning says what uses each. `--delete-schemas-not-in-code` deletes those that
  nothing uses: a `deprecated` one at once, any other after asking, or not at all in CI. **A schema in use is never deleted**, whatever the
  options ([schemas that are not in your code](docs/schemas.md#schemas-that-are-not-in-your-code)).
- Before sending, checks what Localess would refuse, against the code's schemas and the space's: a schema whose type would change
  (`Schema 'card': its type is node and can't change to root. …`); in a created or updated schema, a field name used twice, a `previewField`
  that isn't one of its fields or can't be a preview (e.g. a `schemas` field), a block field naming a schema that isn't a `node`, or an
  option field whose source isn't an `enum`. Any of these exits `1` without sending, `--dry-run` included. Localess checks again on the push
  and writes all or nothing.
- **Asks before content leaves the website:** when documents hold content the push takes away (a field deleted, renamed or changed to a kind
  that can't take the value, a block or an enum value no longer allowed, translations turned off), it lists them and asks `Push anyway?`.
  `--accept-data-loss` pushes without asking. It also asks before old translations come back, or values stay that no longer fit their field.
  In CI, where nobody can answer, it stops and exits `1`, and so does `--dry-run`. Localess refuses a push that takes more than was listed.
  To move the content first, mark the field, enum value or schema `deprecated: true`
  ([renaming or removing a field](docs/schemas.md#renaming-or-removing-a-field)).
- Nothing to create or update: prints `No schemas to create or update (N unchanged).` and sends nothing.
- `--dry-run` prints `Dry run: would create N, update N schemas (N unchanged). Nothing was sent.`
- Otherwise prints the server's message (`Created N, updated N schemas (N unchanged)`), then reconciles the pre-push diff against the
  server's returned ids and prints a `⚠ Prediction mismatch` warning (without failing) for any schema whose predicted status differs from
  the server's actual outcome — e.g. a concurrent change made between the preview and the push.

---

## Agent Docs

### `localess agents-md`

Writes the agent docs of the installed `@localess/*` packages into the project's `AGENTS.md`, so coding agents read the rules and doc index
of the versions you installed in every session. Run it in your app's folder (no login needed; it reads local files only):

```bash
npx @localess/cli agents-md
```

It reads the `@localess/*` packages listed in `package.json` (`dependencies`, `devDependencies`, `peerDependencies`,
`optionalDependencies`), finds each in `node_modules` (also hoisted, up to the repository root), and writes a block between
`<!-- BEGIN:localess-agent-rules -->` and `<!-- END:localess-agent-rules -->` into `AGENTS.md`, creating the file if needed. For a package
that ships `AGENTS.md`, the block holds its rules and doc index, with paths into `node_modules`; for one that ships only `SKILL.md`, a line
pointing to it. Everything outside the markers is kept, and so are the file's line endings. A second run with nothing changed writes
nothing.

Claude Code reads `CLAUDE.md`, not `AGENTS.md`, so by default the command also creates `CLAUDE.md` containing `@AGENTS.md`, or adds that
line to an existing `CLAUDE.md` or `.claude/CLAUDE.md` that lacks it. It warns about lines that still import the `SKILL.md` of a package the
block now covers, which that package no longer ships, without changing them.

| Option           | Description                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `--dir <path>`   | Folder of the project: its `package.json`, `AGENTS.md` and `CLAUDE.md` (default: the current folder) |
| `--check`        | Write nothing; exit `1` when the block does not match the installed packages (for CI)                |
| `--dry-run`      | Print what would change and write nothing                                                            |
| `--remove`       | Remove the block from `AGENTS.md` (and the file, if nothing else is left)                            |
| `--no-claude-md` | Leave `CLAUDE.md` alone                                                                              |
| `-v, --verbose`  | Print every file action (to stderr)                                                                  |

Run it again after adding, removing or upgrading a `@localess/*` package: the block is a copy. A project that no longer lists any
`@localess/*` package gets the block removed. It exits `1`, writing nothing, when a listed package is not installed (install first; Yarn
Plug'n'Play needs `nodeLinker: node-modules`), when `package.json` is missing or invalid, or when `AGENTS.md` has a broken block (two BEGIN
markers, or one with no END), naming the lines.

---

## Stored Files

| File                               | Description                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `.localess/credentials.json`       | Stored login credentials (created by `localess login`, mode `0600`)                                        |
| `.localess/localess.d.ts`          | Generated TypeScript definitions (created by `localess type generate`)                                     |
| `schemas/*.ts`, `schemas/index.ts` | Generated schema definitions (created by `localess schema pull`; path via `--path`)                        |
| `AGENTS.md`, `CLAUDE.md`           | The Localess block of agent docs, and the `@AGENTS.md` import (created or updated by `localess agents-md`) |

> `localess login` appends `.localess` to `.gitignore` automatically. To commit the generated types, add them once with
> `git add -f .localess/localess.d.ts`: git keeps tracking a file it already tracks, and the credentials stay ignored. Do not replace the
> `.localess` line with `.localess/credentials.json`: `login` appends `.localess` again whenever that exact line is missing. Or write the
> types outside `.localess` with `type generate --path`.

---

## Verbose Output

`-v, --verbose` is accepted by **every command** and prints one `[verbose]` line for every connection and file action: the npm update check,
each API request (a `→` line before it is sent, then `←` with the status and the time, or `✗` with the reason) and retry, and each file
read, written, deleted or run. It also shows where the credentials come from, what was compared or planned, the stack trace of an error, and
the exit code. Never in it: the token (shown as `***`) and the text of translations; only names and counts. Verbose lines go to **stderr**,
so stdout is the same with and without `-v` and can be piped.

Without `-v`, a command prints its result, warnings, and errors in one line.

```
$ npx @localess/cli translation pull en -p en.json -v
[verbose] CLI 5.0.0: npx @localess/cli translation pull en (format=flat, path=en.json)
[verbose] → GET https://registry.npmjs.org/@localess/cli/latest
[verbose] credentials: environment variables (space demo on https://cms.example.com)
[verbose] → GET https://cms.example.com/api/management/v1/spaces/demo/translations/en
[verbose] ← 200 GET https://cms.example.com/api/management/v1/spaces/demo/translations/en (42 ms)
[verbose] version check: Localess 5.0.0 works with CLI 5.0.0
[verbose] received 4 translations for "en"
[verbose] wrote en.json (102 bytes)
Saved 4 translations for "en" to en.json
[verbose] ← 200 GET https://registry.npmjs.org/@localess/cli/latest (95 ms)
[verbose] update check: 5.0.0 is up to date
[verbose] exit 0
```

---

## Platform Compatibility Check

Localess names its version on every Management API answer (`X-Localess-Version`), and the CLI compares it in the first answer a command
gets: no extra request. A Localess older than the command needs (`5.4.0` for `schema pull`, `diff`, `push` and `type generate`, `5.0.0` for
the others) stops the command with exit `1`, `diff` with `2`. Commands read before they write, so nothing was changed by then. A newer
Localess is fine, a newer major included, and so is one that names no version.

The other way round, a Localess that can no longer serve your CLI answers `426`, and the error box says which `@localess/cli` to install:
Localess 5.4.0 and later do for the same four commands of a CLI before 5.4.0, whose push would take `deprecated` off.

CLI 5 talks to the Management API, which Localess 4 doesn't have: use `@localess/cli@4` there.

## Update Notifications

Every command checks the npm registry for a newer `@localess/cli` version (3-second timeout, failures ignored silently) and, after the
command finishes, prints an "Update available" box to stderr with the `npm install --save-dev @localess/cli@<tag>` command when one exists.
Pre-release (`-dev.*`) installs also check the `dev` dist-tag; a newer stable release always wins over a newer dev build.

The check is skipped, with no request to npm (said only with `--verbose`), when `LOCALESS_SKIP_UPDATE_CHECK` or `NO_UPDATE_NOTIFIER` is set
to any value, or `CI` is set to anything but `false` or `0`, as GitHub Actions, GitLab CI and most CI systems do: CI installs from your
lockfile, and a network without npm access would wait for the timeout on every command.

## API Errors

The CLI calls the Management API (`<origin>/api/management/v1/spaces/{spaceId}/…`) with the token in `Authorization: Bearer`; the token
never appears in a URL, the verbose output or an error. Any non-OK response is rendered as a boxed error (`Status`, optional `Code`, `URL`,
and a `Hint`) and the command exits `1`. A `401` hint explains that a Management token is needed and links to your space's token settings
page; a `403` hint names a proxy or a firewall in front of Localess. A `404` from an origin without the Management API says so, and names
the CLI for Localess 4; one from a schema command that got an answer before says that Localess 5.4.0 is needed. A `426` names the CLI
version to install. A `503` with `Retry-After` (the space is being imported) is reported at once. Network errors and other `5xx` responses
are retried 3 times with a 500 ms delay before failing.

---

## Documentation

| File                                      | Covers                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [setup.md](./docs/setup.md)               | Install, the Management token, `login` / `logout`, credentials, the version check, output and `--verbose`, API errors, files written |
| [translations.md](./docs/translations.md) | `translation push`, `pull` and `diff`, update strategies, file formats, sync directions                                              |
| [types.md](./docs/types.md)               | `type generate` and the generated file                                                                                               |
| [schemas.md](./docs/schemas.md)           | `schema validate`, `pull`, `diff` and `push`                                                                                         |
| [ci.md](./docs/ci.md)                     | which check on pull requests, on merge, on a schedule; the local workflow                                                            |
| [agents-md.md](./docs/agents-md.md)       | `agents-md` and its options                                                                                                          |

Guide on the Localess website: [CLI](https://localess.app/docs/cli).

## AI Coding Agents

This package ships its documentation for AI coding agents: [`AGENTS.md`](./AGENTS.md) (which command for which job, rules, an index) and
[`docs/`](./docs). Agents do not search `node_modules` on their own: run [`localess agents-md`](#localess-agents-md) in your project, which
copies the rules and doc index of every installed `@localess/*` package, this one included, into your `AGENTS.md`. It replaces the
`SKILL.md` of 4.x, which is no longer shipped.

---

## License

[MIT](./LICENSE) © [Lessify](https://github.com/Lessify)

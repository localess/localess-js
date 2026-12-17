# @localess/cli Reference

Command-line interface for the Localess headless CMS. Handles authentication, translation sync, TypeScript type generation, and schema pull/diff/push.

**Requires:** Node.js >= 24.15.0.

## Installation

```bash
npm install -g @localess/cli
# or without installing
npx @localess/cli [command]
```

## Authentication

### `localess login`

```bash
localess login \
  --origin https://my-localess.web.app \
  --space YOUR_SPACE_ID \
  --token YOUR_MANAGEMENT_TOKEN
```

| Flag | Description |
|---|---|
| `-o, --origin <url>` | Localess instance URL |
| `-s, --space <id>` | Space ID (from Space settings) |
| `-t, --token <token>` | Management token, `mgt_…` (masked input) |
| `-v, --verbose` | Print every connection and file action to stderr |

The CLI needs a **Management token** (`mgt_…`, created in Space Settings → Tokens and shown only once). Public and preview tokens are for websites and don't work with the CLI; tokens from before Localess 5.0.0 no longer exist. `login`, `LOCALESS_TOKEN` and the credentials file warn when the token doesn't start with `mgt_`.

What it does:
1. Checks for existing credentials (env vars or file) — if found, prints the space and where the credentials come from, and exits; with `--origin`, `--space` or `--token` values other than those in use it exits `1` (run `localess logout` first to switch)
2. Prompts interactively for any missing options
3. Validates credentials against the API (`GET /api/management/v1/spaces/{spaceId}` with the token in `Authorization: Bearer`); exits `1` without saving on failure
4. Saves credentials to `.localess/credentials.json` (mode `0o600`)
5. Appends `.localess` to `.gitignore` automatically (creates the file if absent)

### `localess logout`

```bash
localess logout
```

Clears `.localess/credentials.json` (overwrites it with `{}`). If authenticated via environment variables, instructs you to unset them manually.

## Credential Resolution

Credentials are resolved in this priority order:

1. **Environment variables** (highest priority — recommended for CI/CD; all three must be set)
2. **`.localess/credentials.json`** in the current working directory (file-based — for local development)

Commands that need credentials exit `1` with `Not logged in` when neither source is available. After any command, the CLI checks the npm registry (3-second timeout, failures ignored) and prints an "Update available" box to stderr if a newer `@localess/cli` exists (pre-release installs also check the `dev` tag; a newer stable release wins).

### Verbose output

`-v, --verbose` is accepted by **every command** and prints one `[verbose]` line for every connection and file action: the npm update check, the platform version check, each API request (a `→` line before it is sent, then `←` with the status and the time, or `✗` with the reason) and retry, and each file read, written, deleted or run. It also shows where the credentials come from, what was compared or planned, the stack trace of an error, and the exit code. Never in it: the token (shown as `***`) and the text of translations; only names and counts. Verbose lines go to **stderr**, so stdout is the same with and without `-v` and can be piped.

Without `-v`, a command prints its result, warnings, and errors in one line.

```
$ localess translation pull en -p en.json -v
[verbose] CLI 5.0.0: localess translation pull en (format=flat, path=en.json)
[verbose] → GET https://registry.npmjs.org/@localess/cli/latest
[verbose] credentials: environment variables (space demo on https://cms.example.com)
[verbose] → GET https://cms.example.com/assets/version.json
[verbose] ← 200 GET https://cms.example.com/assets/version.json (18 ms)
[verbose] version check: platform 5.0.0 works with CLI 5.0.0
[verbose] → GET https://cms.example.com/api/management/v1/spaces/demo/translations/en
[verbose] ← 200 GET https://cms.example.com/api/management/v1/spaces/demo/translations/en (42 ms)
[verbose] received 4 translations for "en"
[verbose] wrote en.json (102 bytes)
Saved 4 translations for "en" to en.json
[verbose] ← 200 GET https://registry.npmjs.org/@localess/cli/latest (95 ms)
[verbose] update check: 5.0.0 is up to date
[verbose] exit 0
```

## Platform Compatibility Check

The CLI and the platform are released in lockstep: a `5.x.x` CLI is designed against a `5.x.x` platform. Before running a command, the CLI reads the platform's version from `<origin>/assets/version.json` and enforces two rules:

1. **The majors must match.** A `5.x.x` CLI refuses a `4.x.x` or `6.x.x` platform (use `@localess/cli@4` against Localess 4.x: CLI 5 talks to the Management API, which 4.x doesn't have).
2. **The platform must meet the command's minimum**, from the compatibility matrix below.

A confirmed incompatibility **blocks the command** — every command, not only the ones that write — and exits `1` before any API call, because an unmet requirement means the command cannot work correctly.

### Compatibility matrix

| Command | Minimum platform |
|---|---|
| `login` | — (no platform call) |
| `logout` | — (no platform call) |
| `schema validate` | — (reads local files only) |
| `schema pull` | 5.0.0 |
| `schema diff` | 5.0.0 |
| `schema push` | 5.0.0 |
| `translation pull` | 5.0.0 |
| `translation push` | 5.0.0 |
| `translation diff` | 5.0.0 |
| `type generate` | 5.0.0 |

Entries are minimums, not ranges. A *future* platform that breaks a command can't be predicted from the CLI, so that direction is covered by rule 1 instead. Every command must appear in the matrix — a test walks the command tree and fails on a missing or stale entry, so adding a command forces a deliberate choice.

### When the check does not block

| Situation | Behaviour |
|---|---|
| Both rules satisfied | Runs normally, prints nothing |
| Command makes no platform call | Skipped, so it works offline and against any platform |
| No credentials configured | Skipped — the command reports the auth problem itself |
| Version undeterminable | Skipped silently and the command proceeds |
| `LOCALESS_SKIP_VERSION_CHECK` set | Skipped entirely; the version is not even fetched |

"Undeterminable" covers a non-2xx response, an unreachable host, a malformed body, and a 3-second timeout. A network problem can never stop a command — only a *confirmed* incompatibility does.

That version file is emitted by the platform's web build and served by the Localess server (Firebase Hosting up to 4.x), so it is present on every normally deployed instance. It is **not** served by an API-only deployment, where the check reports "unknown" and proceeds.

### Environment variables

```bash
export LOCALESS_ORIGIN=https://my-localess.web.app
export LOCALESS_SPACE=YOUR_SPACE_ID
export LOCALESS_TOKEN=YOUR_MANAGEMENT_TOKEN

# Optional: bypass the platform compatibility check (any value)
export LOCALESS_SKIP_VERSION_CHECK=1
```

### File-based credentials

```json
// .localess/credentials.json
{
  "origin": "https://my-localess.web.app",
  "space": "YOUR_SPACE_ID",
  "token": "YOUR_MANAGEMENT_TOKEN"
}
```

> Never commit `.localess/credentials.json`. `localess login` adds `.localess` to `.gitignore` automatically.

> `localess translation` was previously `localess translations`, and `localess type` was `localess types`. The old plural names still work as aliases.

## `localess translation push`

Upload a local JSON translation file to Localess. Prints only the keys the selected `--type` acts on, as `+`/`~`/`-` lines under a summary such as `Added 1 translation in locale "en".` or, with `--dry-run`, `Dry run: would add 1 translation in locale "en":` (`No translations to add for locale "en".` when there is nothing to do). It does not print a full diff; use `translation diff` for that. `update-existing`, `delete-missing-key` and `delete-missing-value` first ask the server for a dry run, list the affected keys and prompt for confirmation (skippable with `-y, --yes`, automatically skipped under `--dry-run`, and nothing is pushed when the dry run reports no keys); `add-missing` never prompts since it is additive-only. Declining the prompt prints `Aborted.` and exits `1`.

The server responds with `{ message, ids, dryRun? }`, where `ids` lists only the keys the push type wrote (or would write).

```bash
localess translation push <locale> --path <file> [options]
```

| Flag | Default | Description |
|---|---|---|
| `-p, --path <path>` | required | Path to the translations JSON file |
| `-f, --format <format>` | `flat` | File format: `flat` or `nested` |
| `-t, --type <type>` | `add-missing` | Update strategy (see below) |
| `--dry-run` | `false` | Preview changes without applying (also skips confirmation) |
| `-y, --yes` | `false` | Skip the confirmation prompt |
| `-v, --verbose` | `false` | Print every connection and file action to stderr |

### Update strategies

| Strategy | Behaviour | Confirmation |
|---|---|---|
| `add-missing` | Only adds keys absent from Localess | Never |
| `update-existing` | Only updates keys already in Localess — overwrites edits made in Localess since your last pull | Prompted |
| `delete-missing-key` | Deletes keys absent from the local file **in every locale** — run it with a complete file (normally the source locale) | Prompted |
| `delete-missing-value` | Removes only `<locale>`'s value of keys absent from the local file; other locales keep theirs | Prompted |

The two delete strategies differ in scope: `delete-missing-key` deletes keys **from every locale** — the pushed `<locale>` only selects the file — so run it with a complete file, normally the source locale; `delete-missing-value` removes only `<locale>`'s value and leaves other languages untouched. The preview, prompt and summary state the scope (`… in every locale` / `the "de" value of … (other locales keep theirs)`).

### File formats

**Flat** (default):
```json
{ "common.submit": "Submit", "nav.home": "Home" }
```

**Nested** (flattened automatically before uploading):
```json
{ "common": { "submit": "Submit" }, "nav": { "home": "Home" } }
```

### Examples

```bash
localess translation push en --path ./locales/en.json
localess translation push de --path ./locales/de.json --type update-existing
localess translation push de --path ./locales/de.json --type delete-missing-value
localess translation push en --path ./locales/en.json --type delete-missing-key
localess translation push fr --path ./locales/fr.json --dry-run
localess translation push de --path ./locales/de.json --format nested
```

## `localess translation pull`

Download translations from Localess to a local JSON file. Keys are sorted alphabetically (recursively for `nested`) for stable, diff-friendly output. In `nested`, a key that is also the parent of other keys (`button` beside `button.save`) keeps its child keys; its own value is left out and listed in a warning. Use `flat` to keep every key.

By default the file is what the app is served: any key with no value in `<locale>` holds the **fallback locale's text**. That suits bundling translations into an app, but not files you edit and push back — `push --type update-existing` would save that fallback text as `<locale>` translations. Use `--raw` for those: it writes only the values actually stored for the locale, leaving gaps as gaps All three are read through the Management API with the CLI's token (`?version=published`, `?version=draft`, or no `version` for `--raw`). A locale the space doesn't have is refused rather than silently served as the fallback locale.

```bash
localess translation pull <locale> --path <file> [options]
```

| Flag | Default | Description |
|---|---|---|
| `-p, --path <path>` | required | Output file path |
| `-f, --format <format>` | `flat` | File format: `flat` or `nested` |
| `--draft` | `false` | Pull the draft (unpublished) version |
| `--raw` | `false` | Pull only the values stored for the locale, without fallback filling — for files you edit and push back. Cannot be combined with `--draft` |
| `-v, --verbose` | `false` | Print every connection and file action to stderr |

```bash
localess translation pull en --path ./locales/en.json
localess translation pull de --path ./locales/de.json --format nested
localess translation pull en --path ./locales/en.json --draft
localess translation pull de --path ./locales/de.json --raw
```

## `localess translation diff`

Read-only comparison between a local translations file and the space — published by default, the draft with `--draft`, or the values stored for the locale with `--raw` (exactly what `push` acts on). Groups keys into `Only in file`/`Different`/`Only in Localess` sections (color-coded, git-diff style `+`/`~`/`-` symbols; direction-neutral labels); unchanged keys collapse into a count by default. Also prints the checks `schema push` would fail (type change, field rules) under `Localess would refuse a push:`. Exits `1` on any drift or refused check — use as a CI gate. A locale the space doesn't have is refused (checked when the token can read the space).

```bash
localess translation diff <locale> --path <file> [options]
```

| Flag | Default | Description |
|---|---|---|
| `-p, --path <path>` | required | Path to the local translations file |
| `-f, --format <format>` | `flat` | File format: `flat` or `nested` |
| `--draft` | `false` | Compare against the draft version |
| `--raw` | `false` | Compare against stored values, without fallback filling — what `push` acts on. Cannot be combined with `--draft` |
| `-a, --all` | `false` | Also print unchanged keys |
| `-v, --verbose` | `false` | Print every connection and file action to stderr |

```bash
localess translation diff en --path ./locales/en.json
localess translation diff en --path ./locales/en.json --all
localess translation diff de --path ./locales/de.json --raw
```

Report layout: `Only in file (n)` / `Different (n)` / `Only in Localess (n)` sections (empty ones omitted), an `N unchanged (use --all to show)` line, then either `N translations differ: a only in file, b different, c only in Localess.` or `In sync.`.

### Syncing translations

The translation commands are stateless building blocks: each has a fixed direction, and you choose the direction
per locale and per step.

| Source (`pull`, `diff`) | Flag |
|---|---|
| published, fallback-filled | *(default)* |
| draft, fallback-filled | `--draft` |
| stored values, no fallback filling | `--raw` |

- `pull` replaces the file with Localess's version — Localess wins.
- `push --type …` applies one operation from the file — the file wins: `add-missing`, `update-existing`,
  `delete-missing-key` (every locale), `delete-missing-value` (this locale only).
- `diff` shows `Only in file` / `Different` / `Only in Localess` against the same source `pull` would use and
  exits 1 on drift; `diff --raw` predicts exactly what `push` would act on.

Typical setups:

- **Code owns everything:** `push --type add-missing` and `update-existing` per locale; `diff --raw` as a CI gate.
- **Localess owns everything:** `pull` per locale at build time; translators edit in Localess.
- **Code owns keys and the source language, translators own the rest:** `push en --type add-missing` /
  `update-existing` / `delete-missing-key` from the source file; `pull <locale>` for the other locales.

## `localess type generate`

Generate TypeScript type definitions from your Localess space's schemas.

```bash
localess type generate [--path <output>] [--prefix <prefix>]
```

| Flag | Default | Description |
|---|---|---|
| `-p, --path <path>` | `.localess/localess.d.ts` | Output file path |
| `--prefix <prefix>` | `''` | Prefix prepended to every generated type name (including the helper types and `ContentData`) |
| `-v, --verbose` | `false` | Print every connection and file action to stderr |

> **Prerequisite:** A Management token (`mgt_…`), like every CLI command that talks to Localess.

What it does:
1. Fetches the schema definitions from your space (`GET /schemas`)
2. Generates a single `.d.ts` file: `ContentAsset`/`ContentLink`/`ContentReference`/`ContentRichText` helper interfaces, one `interface` per `ROOT`/`NODE` schema (fields sorted by name; optional unless `required: true`; `_id: string` plus a literal `_schema: '<schemaId>'`), one string-literal union per `ENUM` schema, and a `ContentData` union of all `ROOT` types

```bash
localess type generate
localess type generate --path src/types/localess.d.ts
localess type generate --prefix Localess   # LocalessPage, LocalessContentAsset, LocalessContentData, ...
```

Generated output:
```typescript
/**
 * Generated by Localess CLI
 * Do not edit manually.
 */
export interface ContentAsset { kind: 'ASSET'; uri: string; }
// ... ContentLink, ContentReference, ContentRichText

export interface Page {
  /** Unique identifier of a component in a content. */
  _id: string;
  /** Unique identifier for the Schema object. */
  _schema: 'page';
  body?: (HeroSection | CardGrid | RichTextBlock)[];
  title: string;
}

export type ContentData = Page;
```

Using generated types:
```typescript
import type { Page } from './.localess/localess';
const content = await client.getContentBySlug<Page>('home');
```

## Schema Commands

Define schemas in TypeScript with `@localess/schema` (`defineSchema`/`defineEnum`/`defineConfig`) and sync them with a space. See [docs/schema.md](schema.md) for the authoring API.

Entry file: a TS/JS file exporting the result of `defineConfig()` (convention: `schemas/index.ts`).

> **Prerequisite:** A Management token (`mgt_…`), like every CLI command that talks to Localess.

### `localess schema validate <entry>`

No login, and no call to Localess (only the npm update check). Loads the entry with `jiti` (default export first, then named exports; first value shaped like a `defineConfig()` result wins), prints each `validate()` issue as `ERROR|WARNING <code> <path> — <message>`; exits `1` on any error-severity issue or if no config is found. `--format json` prints the full `ValidationResult` instead.

```bash
localess schema validate ./schemas/index.ts
localess schema validate ./schemas/index.ts --format json
```

### `localess schema pull [--path <dir>] [--print-width <n>]`

(Re)generates one TS definition file per schema (kebab-case name, e.g. `HeroBlock` → `hero-block.ts`) plus `index.ts` (`export const config = defineConfig({ schemas: [...] })`) from the space, into `--path` (default `schemas`). Repeatable: only overwrites/deletes files it previously generated (marked with a header comment); a same-named hand-written file without that marker is skipped and reported, never overwritten. Each field is emitted wrapped in `defineField(...)` rather than as a bare object literal (`import { defineField, defineSchema } from '@localess/schema'`; `defineEnum` for `ENUM`s). References to other pulled schemas (`source`, `schemas`) become `import { X } from './x'` statements and by-value refs; unknown ids stay strings. A `defineField(...)` call wraps to one property per line once it would exceed `--print-width` columns (default `80`, Prettier's own default — set it to match your own project's `.prettierrc`, since that's a per-project preference this CLI doesn't assume). Output is deterministic for a given input and `--print-width`.

```bash
localess schema pull
localess schema pull --path src/schemas
localess schema pull --print-width 100
```

### `localess schema diff <entry>`

Read-only comparison, same grouped/colored report layout as `translation diff`, with the same section names (`Only in code`, `Different`, `Only in Localess`); unchanged schemas collapsed into a count by default. Equality follows Localess's own change detection (`isSchemaChanged`): only the properties it stores, labels in any order, fields and enum values compared as key-sorted JSON. Exits `1` on any drift — use as a CI gate. Does not run `validate()` first (unlike `push`).

```bash
localess schema diff ./schemas/index.ts
localess schema diff ./schemas/index.ts --all   # also list unchanged schemas
```

### `localess schema push <entry> [--dry-run] [-a]`

Validates, diffs, checks, then pushes; the push **creates and updates only**. The pre-push diff uses the same grouped/colored report as `schema diff` (`-a, --all` to also list unchanged schemas).

```bash
localess schema push ./schemas/index.ts --dry-run   # preview, nothing sent
localess schema push ./schemas/index.ts             # create and update
```

Aborts (exit `1`) without pushing if validation reports any error, or if the push would be refused: a schema whose type would change, or, in a created or updated schema, a duplicate field name, a `previewField` that can't be the preview, or a block/option field naming a schema of the wrong type (checked against the code's and the space's schemas). Schemas only in Localess are kept: the report lists them and a warning counts them; delete them in the app. With nothing to create or update it sends nothing; `--dry-run` prints `Dry run: would create N, update N schemas (N unchanged). Nothing was sent.`. Otherwise it prints the server's message, then reconciles the pre-push diff against the returned `ids` and prints a `⚠ Prediction mismatch` warning (without failing the command) for any schema id whose predicted status didn't match what the server actually did — e.g. a concurrent change made between the preview and the push.

## CI/CD Integration

Use environment variables — no `localess login` step required.

```yaml
# .github/workflows/sync-translations.yml
name: Sync translations
on:
  push:
    paths: ['locales/**']
jobs:
  push-translations:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '24' }
      - run: npm install -g @localess/cli
      - run: localess translation push en --path ./locales/en.json
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

Generate types in CI:
```yaml
      - run: localess type generate --path src/types/localess.d.ts
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

Gate merges on schema drift:
```yaml
      - run: localess schema validate ./schemas/index.ts
      - run: localess schema diff ./schemas/index.ts
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

## Local Development Workflow

```bash
# 1. Authenticate once
localess login

# 2. Generate types after schema changes in Localess CMS
localess type generate

# 3. Pull latest translations
localess translation pull en --path ./locales/en.json

# 4. Edit locally, then push (dry-run first)
localess translation push en --path ./locales/en.json --dry-run
localess translation push en --path ./locales/en.json
```

## Files Written by the CLI

| File | Created by | Permissions | Purpose |
|---|---|---|---|
| `.localess/credentials.json` | `localess login` | `0o600` (owner only) | Persisted auth credentials |
| `.localess/localess.d.ts` | `localess type generate` | Standard | Generated TypeScript types (path via `-p, --path`) |
| `schemas/<kebab-case-id>.ts`, `schemas/index.ts` | `localess schema pull` | Standard | Generated `@localess/schema` definitions (dir via `-p, --path`; each file starts with the pull marker comment) |

## .gitignore Notes

`localess login` automatically appends `.localess` to `.gitignore`. To commit generated types while protecting credentials:

```gitignore
.localess/credentials.json
# .localess/localess.d.ts  ← uncomment if regenerating in CI instead of committing
```

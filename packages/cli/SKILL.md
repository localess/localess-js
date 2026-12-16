# SKILL: @localess/cli

## Overview

`@localess/cli` is the **command-line interface** for the Localess headless CMS platform. It enables:

- Authenticating with a Localess instance
- Pushing, pulling, and diffing translations (flat and nested JSON formats supported throughout)
- Generating TypeScript type definitions from your space's schemas
- Validating, pulling, diffing, and pushing code-defined schemas (`@localess/schema`) against your space

**Status:** v5.0.0. Requires Node.js >= 24.15.0 and Localess 5.0.0 or later (use `@localess/cli@4` against Localess 4.x). Binary name: `localess`.

**Token.** Every command that talks to Localess uses the **Management API** (`<origin>/api/management/v1/spaces/{spaceId}/…`) with a **Management token** (`mgt_…`, created in Space Settings → Tokens and shown only once) sent as `Authorization: Bearer`. The token never appears in a URL, the verbose output or an error box. Public (`pub_…`) and preview (`prv_…`) tokens are for websites and get `401`; tokens from before Localess 5.0.0 no longer exist. `login`, `LOCALESS_TOKEN` and the credentials file warn when the token doesn't start with `mgt_`.

Command groups use **singular** nouns: `localess login`, `localess logout`, `localess translation <pull|push|diff>`, `localess type generate`, `localess schema <validate|pull|diff|push>`. Commands that need credentials exit `1` with `Not logged in` when no session is found. After any command, the CLI checks the npm registry (3-second timeout, failures ignored) and prints an "Update available" box to stderr if a newer `@localess/cli` exists.

**Output and `--verbose`.** `-v, --verbose` is accepted by **every command** and prints one `[verbose]` line for every connection and file action: the npm update check, the platform version check, each API request (a `→` line before it is sent, then `←` with the status and the time, or `✗` with the reason) and retry, and each file read, written, deleted or run. It also shows where the credentials come from, what was compared or planned, the stack trace of an error, and the exit code. Never in it: the token (shown as `***`) and the text of translations; only names and counts. Verbose lines go to **stderr**, so stdout is the same with and without `-v` and can be piped.

Without `-v`, a command prints its result, warnings, and errors in one line. An unknown `--format` or `--type` value is refused with the allowed choices.

**Platform compatibility check.** CLI and platform ship in lockstep. Before each command the CLI reads the platform's version from `<origin>/assets/version.json` and enforces two rules: the majors must match (a `5.x.x` CLI refuses a `4.x.x` or `6.x.x` platform), and the platform must meet that command's minimum from the compatibility matrix in `platform-version.ts`. A confirmed incompatibility **blocks the command** — all commands, not just writes — printing an error and exiting `1` **without calling the API**.

Currently every platform-facing command requires `5.0.0`; `login`, `logout` and `schema validate` make no platform call and are exempt. Entries are minimums only — a future platform that breaks a command can't be predicted CLI-side, so that direction is covered by the major-match rule. `platform-version.matrix.test.ts` walks the command tree and fails on a missing or stale entry, so a new command must declare its requirement.

The check is skipped (said only with `--verbose`) — never blocking — when the command makes no platform call, no credentials are configured, the version can't be determined (non-2xx, unreachable, malformed, or a 3-second timeout), or `LOCALESS_SKIP_VERSION_CHECK` is set to any value. API-only deployments don't serve that asset, so the check reports "unknown" and proceeds there.

---

## Installation

```bash
npm install -g @localess/cli
# or use npx
npx @localess/cli [command]
```

---

## Authentication

### Login

Authenticate and persist credentials locally. Interactive prompts fill in any missing options.

```bash
localess login \
  --origin https://my-localess.web.app \
  --space YOUR_SPACE_ID \
  --token YOUR_MANAGEMENT_TOKEN
```

**Options:**

| Flag                   | Description                     |
|------------------------|---------------------------------|
| `-o, --origin <url>`   | Localess instance URL           |
| `-s, --space <id>`     | Space ID (from Space settings)  |
| `-t, --token <token>`  | Management token, `mgt_…` (masked input prompt) |
| `-v, --verbose`        | Print every connection and file action to stderr |

**Behavior:**
1. Checks for existing credentials (env vars or file) — if found, prints the space and where the credentials come from, and exits; with `--origin`, `--space` or `--token` values other than those in use it exits `1` (run `localess logout` first to switch)
2. Prompts interactively for any missing options
3. Validates credentials by calling the API (`GET /api/management/v1/spaces/{spaceId}` with the token in `Authorization: Bearer`); on failure prints `Login failed` with the reason and exits `1` without saving
4. Saves credentials to `.localess/credentials.json` (mode `0o600`)
5. Automatically adds `.localess` to `.gitignore` (creates the file if absent; skips if the entry already exists)

### Logout

```bash
localess logout
```

- Clears `.localess/credentials.json` (writes `{}`)
- If authenticated via environment variables, instructs you to unset them manually
- Accepts `-v, --verbose`; exits `1` with the reason when the file can't be cleared

---

## Credential Storage

Credentials are resolved in this priority order:

1. **Environment variables** (highest priority) — used only when all three of `LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN` are set
2. **`.localess/credentials.json`** (file-based, relative to the current working directory) — must contain all of `origin`, `space`, `token`; an empty `{}` (as written by `logout`) counts as logged out

### Environment Variables

```bash
export LOCALESS_ORIGIN=https://my-localess.web.app
export LOCALESS_SPACE=YOUR_SPACE_ID
export LOCALESS_TOKEN=YOUR_MANAGEMENT_TOKEN
```

Recommended for **CI/CD pipelines** — no `localess login` step needed.

### File-based Credentials

```json
// .localess/credentials.json
{
  "origin": "https://my-localess.web.app",
  "space": "YOUR_SPACE_ID",
  "token": "YOUR_MANAGEMENT_TOKEN"
}
```

> `.localess` is automatically added to `.gitignore` by `localess login` to prevent credentials from being committed.

---

## Translations

> `localess translation` was previously named `localess translations` (and `localess type` was `localess types`). The old plural names still work as aliases, but new scripts should use the singular form.

### Push Translations

Compare a local JSON translation file with what Localess stores, then send one kind of change. The CLI reads the space's keys (and, for `update-existing`, the locale's stored values) through the Management API, works out which keys the selected `--type` acts on, and sends only those. The server answers `{ message, keys, skipped }`: `keys` were written; `skipped` were sent but not written because Localess changed since the read (a key created meanwhile, a value already equal). Output: the server's message (`1 key created`), the keys as `+`/`~`/`-` lines, any skipped keys; `No translations to add for locale "en".` when there is nothing to do. It does not print a full diff; use `translation diff` for that.

`update-existing` and `delete-missing-key` list the keys and prompt for confirmation (skip with `-y, --yes`); declining prints `Aborted.` and exits `1`. `add-missing` never prompts. `--dry-run` prints what would change and sends nothing — there is no server-side dry run.

Before any request the CLI refuses, naming what it found: a file that is not a JSON object; an empty or non-string value (Localess stores neither, and no strategy clears a value; in a `nested` file too, where a number or `null` is not turned into text); a value over 10,000 characters; for `add-missing`, new keys outside the key rule (a letter first, then letters, digits, `-`, `_` or `.`, ending in a letter or digit, at most 150 characters); a change over 5 MB, Localess's limit for one request (push the file in parts). `delete-missing-key` also refuses a file with no keys, which would delete every key, `--yes` or not, and stops when Localess doesn't send the space's default locale.

Then it reads the space: a `<locale>` the space doesn't have is refused with exit `1`, naming the space's locales, whatever the `--type`, with `--dry-run` too and even when there is nothing to change.

`delete-missing-key` deletes keys **from every locale**, so it runs only with the space's default locale: its file is the one holding every key, while another locale's file lacks the keys nobody has translated into it yet. Any other `<locale>` is refused before anything is read, naming the default locale.

```bash
localess translation push <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                        |
|------------|------------------------------------|
| `<locale>` | ISO 639-1 locale code: `en`, `de`… |

**Options:**

| Flag                    | Default       | Description                                                              |
|-------------------------|---------------|---------------------------------------------------------------------------|
| `-p, --path <path>`     | required      | Path to the translations JSON file                                        |
| `-f, --format <format>` | `flat`        | File format: `flat` or `nested`                                           |
| `-t, --type <type>`     | `add-missing` | Update strategy: `add-missing`, `update-existing` or `delete-missing-key` |
| `--dry-run`             | `false`       | Print what would change and send nothing (no confirmation prompt)          |
| `-y, --yes`             | `false`       | Skip the confirmation prompt of `update-existing` and `delete-missing-key` |
| `-v, --verbose`         | `false`       | Print every connection and file action to stderr |

**Update Strategies:**

| Strategy          | Behaviour                                                                      | Confirmation                        |
|-------------------|--------------------------------------------------------------------------------|--------------------------------------|
| `add-missing`     | Creates the file's keys that Localess lacks, with their `<locale>` value. A key Localess has is left alone, even without a `<locale>` value — safe for unattended CI | Never |
| `update-existing` | Sets `<locale>`'s value of keys Localess has, where it differs or is missing — **overwrites any edits made in Localess since your last pull**. A file pulled with CLI 4.x or from the CDN API holds the default locale's text where `<locale>` had none: pull again before pushing it | Prompted (unless `-y`/`--dry-run`, or nothing differs) |
| `delete-missing-key` | Deletes keys Localess has that the file lacks, **in every locale**. Default locale only | Prompted (unless `-y`/`--dry-run`, or nothing is stale) |

**File Formats:**

*Flat (default):*
```json
{
  "common.submit": "Submit",
  "nav.home": "Home",
  "errors.required": "This field is required"
}
```

*Nested (automatically flattened before uploading):*
```json
{
  "common": { "submit": "Submit" },
  "nav": { "home": "Home" }
}
```

**Examples:**

```bash
# Basic push — add missing translations only
localess translation push en --path ./locales/en.json

# Update existing translations (don't add new) — prompts for confirmation
localess translation push de --path ./locales/de.json --type update-existing

# Same, but skip the confirmation prompt (e.g. scripted/CI use)
localess translation push de --path ./locales/de.json --type update-existing --yes

# Delete keys absent from the default locale's file, in every locale — prompts for confirmation
localess translation push en --path ./locales/en.json --type delete-missing-key

# Print what would change, send nothing
localess translation push fr --path ./locales/fr.json --dry-run

# Push nested-format translations
localess translation push de --path ./locales/de.json --format nested
```

---

### Pull Translations

Download the translations Localess stores for one locale to a local JSON file. Keys are sorted alphabetically (recursively for `nested`) so output is stable and git-diff-friendly.

Only the values stored for `<locale>` are written: a key with no value in it is left out, so the file can be edited and pushed back. (Sites read the CDN API, which fills such gaps from the default locale; `pull` no longer gives that file — `--draft` and `--raw` were removed in 5.0.0.) A locale the space doesn't have is refused (Localess answers `400`).

```bash
localess translation pull <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                        |
|------------|------------------------------------|
| `<locale>` | ISO 639-1 locale code: `en`, `de`… |

**Options:**

| Flag                    | Default   | Description                          |
|-------------------------|-----------|--------------------------------------|
| `-p, --path <path>`     | required  | Output file path                     |
| `-f, --format <format>` | `flat`    | File format: `flat` or `nested`. In `nested`, a key that is also the parent of other keys (`button` beside `button.save`) keeps its child keys; its own value is left out and listed in a warning. Use `flat` to keep every key. |
| `-v, --verbose`         | `false`   | Print every connection and file action to stderr |

**Examples:**

```bash
# Pull as flat JSON
localess translation pull en --path ./locales/en.json

# Pull as nested JSON
localess translation pull de --path ./locales/de.json --format nested

# Pull German values, edit, push the changes back
localess translation pull de --path ./locales/de.json
localess translation push de --path ./locales/de.json --type update-existing
```

---

### Diff Translations

Read-only comparison between a local translations file and the space — groups keys into `Only in file`/`Different`/`Only in Localess` sections (color-coded, git-diff style `+`/`~`/`-` symbols; the labels are direction-neutral, since the same difference means "push would add it" or "pull would remove it"). `unchanged` keys are collapsed into a single count by default (`--all` to list them) so drift stays visible even with thousands of translations. Exits `1` if anything differs (CI drift gate), `0` when everything is `unchanged`. Compares against the values stored for the locale — exactly what `push` acts on. A locale the space doesn't have is refused (Localess answers `400`). Does not modify anything; use `push` to apply changes.

```bash
localess translation diff <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                        |
|------------|------------------------------------|
| `<locale>` | ISO 639-1 locale code: `en`, `de`… |

**Options:**

| Flag                    | Default  | Description                             |
|-------------------------|----------|------------------------------------------|
| `-p, --path <path>`     | required | Path to the local translations file       |
| `-f, --format <format>` | `flat`   | File format: `flat` or `nested`           |
| `-a, --all`              | `false`  | Also print unchanged keys                 |
| `-v, --verbose`          | `false`  | Print every connection and file action to stderr |

**Examples:**

```bash
# Compare a local file against the space (exits 1 on drift)
localess translation diff en --path ./locales/en.json

# Also list unchanged keys
localess translation diff en --path ./locales/en.json --all

# CI drift gate
- run: localess translation diff en --path ./locales/en.json
```

**Sample output** (2000 translations, 6 changed):

```
Only in file (2)
  + new.key
  + another.new.key

Different (2)
  ~ changed.key
  ~ nested.other.key

Only in Localess (2)
  - removed.key
  - old.unused.key

1994 unchanged (use --all to show)

6 translations differ: 2 only in file, 2 different, 2 only in Localess.
```

When nothing differs the report ends with `In sync.` instead. Sections are printed in the order `Only in file`, `Different`, `Only in Localess`, then `Unchanged` (only with `--all`); empty sections are omitted.

### Syncing translations

The translation commands are stateless building blocks: each has a fixed direction, and you choose the direction
per locale and per step.

`pull` and `diff` read the values Localess stores for the locale, with no fallback filling, the same values `push`
compares against.

- `pull` replaces the file with Localess's version — Localess wins.
- `push --type …` applies one operation from the file — the file wins: `add-missing`, `update-existing`,
  `delete-missing-key` (every locale, default locale only).
- `diff` shows `Only in file` / `Different` / `Only in Localess` against the stored values and exits 1 on drift.

Typical setups:

- **Code owns everything:** `push --type add-missing` and `update-existing` per locale; `diff` as a CI gate.
- **Localess owns everything:** `pull` per locale at build time; translators edit in Localess.
- **Code owns keys and the source language, translators own the rest:** `push en --type add-missing` /
  `update-existing` / `delete-missing-key` from the source file; `pull <locale>` for the other locales.


---

## Type Generation

Generate TypeScript type definitions from your Localess space's schemas.

```bash
localess type generate [--path <output>] [--prefix <prefix>]
```

**Options:**

| Flag                | Default                   | Description                                    |
|----------------------|---------------------------|-------------------------------------------------|
| `-p, --path <path>`  | `.localess/localess.d.ts` | Output file path                                |
| `--prefix <prefix>`  | `''`                      | Prefix to prepend to all generated type names   |
| `-v, --verbose`      | `false`                   | Print every connection and file action to stderr |

> **Prerequisite:** A Management token (`mgt_…`), like every CLI command that talks to Localess.

**What it does:**
1. Fetches the schema definitions from your space (`GET /schemas`)
2. Generates a single `.d.ts` file containing: the `ContentAsset`/`ContentLink`/`ContentReference`/`ContentRichText` helper interfaces; one `interface` per `ROOT`/`NODE` schema (fields sorted by name, optional unless `required: true`, `_id: string` plus a literal `_schema: '<schemaId>'` discriminator); one string-literal union `type` per `ENUM` schema (`string` if it has no values); and a `ContentData` union of all `ROOT` schema types (`unknown` if none)
3. Type names are `PascalCase(schema.id)` with `--prefix` prepended (the prefix also applies to the helper types and `ContentData`)

**Examples:**

```bash
# Default output to .localess/localess.d.ts
localess type generate

# Custom output path
localess type generate --path src/types/localess.d.ts

# Prefix all generated type names to avoid collisions with other type names
localess type generate --prefix Localess
```

**Generated output:**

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

export interface HeroSection {
  _id: string;
  _schema: 'hero-section';
  headline: string;
  image?: ContentAsset;
  subheadline?: string;
}

export type ButtonKind = 'primary' | 'secondary';

/**
* ContentData defined Object to connect all possible root Schemas.
*/
export type ContentData = Page;
```

**Using generated types:**

```typescript
import type { Page, HeroSection } from './.localess/localess';
import { getLocalessClient } from "@localess/react";

const client = getLocalessClient();
const content = await client.getContentBySlug<Page>('home');
// content.data is fully typed as Page
```

---

## Schema Commands

Define Localess schemas in TypeScript with `@localess/schema` and sync them bidirectionally with a Localess space. See [@localess/schema](../schema/SKILL.md) for the authoring API (`defineSchema`, `defineEnum`, `defineConfig`).

Entry-file convention: a TS/JS file exporting the result of `defineConfig()` — by convention `schemas/index.ts`, but any path works.

> **Prerequisite:** A Management token (`mgt_…`), like every CLI command that talks to Localess.

> **Backend version:** `schema pull`/`push` require a Localess backend that serves `GET /schemas` as a `SchemaExport[]` array and exposes `POST /schemas`. Older backends return a `Record<schemaId, Schema>` map instead — this CLI's `getSchemas()` normalizes both shapes automatically, so pulling still works against an older backend, but `push` requires the newer `POST /schemas` endpoint.

### `schema validate <entry>`

No login, and no call to Localess (only the npm update check, whose box goes to stderr, so `--format json` stays valid JSON). Runs `@localess/schema`'s `validate()` against the entry's config and prints each issue (`ERROR`/`WARNING`, code, path, message).

```bash
localess schema validate ./schemas/index.ts
localess schema validate ./schemas/index.ts --format json   # machine-readable, for CI
```

Exit code `1` when any error-severity issue is present; `0` otherwise (warnings alone don't fail). Also exits `1` when the entry file can't be loaded or exports no `defineConfig()` result. `--format json` prints the full `ValidationResult` (`{ ok, issues[] }`) instead of one line per issue. The entry file is loaded with `jiti` — the default export is checked first, then every named export, and the first value shaped like a schema config (`schemas: [{ id, type: 'ROOT'|'NODE'|'ENUM', ... }]`) is used.

### `schema pull [--path <dir>] [--print-width <n>]`

Fetches the space's schemas and (re)generates one TypeScript definition file per schema plus `index.ts` (a `defineConfig()` call) into `--path` (default `schemas`).

```bash
localess schema pull
localess schema pull --path src/schemas
localess schema pull --print-width 100   # match your own .prettierrc printWidth
```

- **File naming.** One file per schema, named by kebab-casing the schema id (`HeroBlock` → `hero-block.ts`), each exporting `const <SchemaId> = defineSchema({...})` / `defineEnum({...})`. `index.ts` imports them all and exports `const config = defineConfig({ schemas: [...] })`.
- **Repeatable and safe to re-run.** Every file pull generates starts with the marker comment `// Generated by \`localess schema pull\`. Do not edit — the next pull overwrites this file.`; pull only ever overwrites or deletes `.ts` files carrying that marker. A file it previously generated but whose schema no longer exists on the server is deleted (`Deleted <file> (schema no longer on server)`); a same-named file without the marker (your own hand-written file) is skipped, left untouched, and reported with a `Skipped ...` warning.
- Cross-schema references (`OPTION`/`OPTIONS` `source`, `SCHEMA`/`SCHEMAS` `schemas`) that point at another pulled schema are emitted as `import { X } from './x'` statements and by-value refs (`source: ButtonType`, `schemas: [Button]`), so pulled definitions read naturally and stay type-checked against each other. Ids not present in the pulled set stay plain strings.
- Each field is emitted wrapped in `defineField(...)`, not as a bare object literal — so a pulled file that's then hand-edited still gets `defineField`'s excess-property checking on the fields you touch. The import line is `import { defineField, defineSchema } from '@localess/schema';` (just `defineSchema` for a schema with no fields; `defineEnum` for `ENUM`).
- A `defineField(...)` call with many properties can exceed a readable line length; `--print-width` (default `80`, Prettier's own default — not tied to this CLI's or any particular project's own `.prettierrc`) sets the column threshold before it wraps to one property per line. Set it to match your own project's `printWidth` so pulled files read like the rest of your codebase.
- Deterministic: the same server state yields byte-identical files, so re-pulling into a committed directory produces a clean `git diff` when nothing changed.

### `schema diff <entry>`

Read-only comparison between the entry's code-defined schemas and the space — groups schemas into `Only in code`/`Different`/`Only in Localess` sections (color-coded, git-diff style `+`/`~`/`-` symbols), the same report format and section names as `translation diff` (`SCHEMA_DIFF_LABELS` in `diff-schemas.ts`, also used by `push`). It also runs the checks `schema push` runs before sending (type change, field rules) and prints any under `Localess would refuse a push:`, exiting `1`. Unchanged schemas are collapsed into a count by default (`-a, --all` to list them). Exits `1` if anything differs (CI drift gate), `0` when everything is `unchanged`. Equality follows the server's own change detection (`isSchemaChanged` in `diff-schemas.ts`): type, `displayName`, `description`, `previewField`, labels in any order, and fields / enum values as key-sorted JSON (array order preserved); other properties are ignored — so `unchanged` here means a push would be a no-op there. Unlike `push`, `diff` does not run `validate()` first.

```bash
localess schema diff ./schemas/index.ts
localess schema diff ./schemas/index.ts --all   # also list unchanged schemas
```

### `schema push <entry> [--dry-run] [-a|--all]`

Validates, diffs, checks, then pushes the entry's schemas to the space. The push **creates and updates only** (`POST /schemas` with `{ schemas }`). The pre-push diff uses the same grouped/colored report as `schema diff` (`-a, --all` to also list unchanged schemas).

```bash
localess schema push ./schemas/index.ts --dry-run   # preview only, nothing sent
localess schema push ./schemas/index.ts             # create and update; schemas only in Localess are kept
```

- Aborts (exit `1`) without pushing if `validate()` reports any error. All issues (errors and warnings) are printed first as `ERROR|WARNING <code> <path> — <message>`; warnings alone don't block.
- Schemas on the server but absent from code are kept: the report lists them under `Only in Localess`, and a warning says how many (`1 schema only in Localess is kept. …`). There is no `--delete` (removed before 5.0.0: Localess refuses to delete a schema contents use, and the CLI can't see that usage); delete schemas in the app.
- Before sending, runs the server's checks against local + remote (`findPushProblems`): a type change (`Schema '<id>': its type is <A> and can't change to <B>. Use a new name, or delete the schema in the app first.`); then, in created or updated components, a field name defined more than once, a `previewField` that isn't one of the schema's fields or is of a kind that can't be a preview (only TEXT, TEXTAREA, NUMBER, COLOR, DATE, DATETIME, BOOLEAN, OPTION, OPTIONS can), a `SCHEMA`/`SCHEMAS` field naming a schema that isn't a NODE, an `OPTION`/`OPTIONS` field whose `source` isn't an ENUM, checked against the types as the push leaves them. Any problem is printed and exits `1` without sending, `--dry-run` included. The server checks again and writes all or nothing (`400 Referential integrity check failed`).
- Nothing to create or update: prints `No schemas to create or update (N unchanged).`, sends nothing, exits `0`.
- `--dry-run` prints `Dry run: would create N, update N schemas (N unchanged). Nothing was sent.`, sends nothing, exits `0`.
- Otherwise prints the server's `message` (`Created N, updated N schemas (N unchanged)`), then reconciles the pre-push diff against the server's returned `ids` (`created`/`updated` lists) and prints a `⚠ Prediction mismatch (local preview vs server result)` block (without failing) for any schema id whose predicted status didn't match the server's actual outcome — e.g. a concurrent change made between the preview and the push. `stale` entries are never sent, so never reconciled. Each line reads `<id>: predicted "<create|update|unchanged>", server reported "<created|updated|unchanged>"`.

### CI recipe

```yaml
- run: localess schema validate ./schemas/index.ts
- run: localess schema diff ./schemas/index.ts     # fails the build on drift
  env:
    LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
    LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
    LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

---

## CI/CD Integration

### GitHub Actions Example

```yaml
# .github/workflows/sync-translations.yml
name: Sync translations

on:
  push:
    paths:
      - 'locales/**'

jobs:
  push-translations:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
      - run: npm install -g @localess/cli
      - run: localess translation push en --path ./locales/en.json
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

### Pull Translations in CI

```yaml
      - run: localess translation pull en --path ./locales/en.json
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
      - run: git diff --exit-code locales/ || (git commit -am "chore: sync translations" && git push)
```

### Generate Types in CI

```yaml
      - run: localess type generate --path src/types/localess.d.ts
        env:
          LOCALESS_ORIGIN: ${{ secrets.LOCALESS_ORIGIN }}
          LOCALESS_SPACE: ${{ secrets.LOCALESS_SPACE_ID }}
          LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
```

---

## Local Development Workflow

```bash
# 1. Authenticate once
localess login

# 2. Pull latest translations
localess translation pull en --path ./locales/en.json

# 3. Edit translations locally...

# 4. Push back (dry-run first)
localess translation push en --path ./locales/en.json --dry-run
localess translation push en --path ./locales/en.json

# 5. Generate types after schema changes in Localess
localess type generate

# 6. Or manage schemas in code: pull once, edit, validate, diff, push
localess schema pull --path ./schemas
localess schema validate ./schemas/index.ts
localess schema diff ./schemas/index.ts
localess schema push ./schemas/index.ts --dry-run
localess schema push ./schemas/index.ts
```

---

## .gitignore

`localess login` automatically appends `.localess` to `.gitignore` in the current working directory (creating the file if it doesn't exist). No manual step is required.

If you want to commit generated types while still ignoring credentials, you can refine the entry manually after login:

```gitignore
# Localess credentials (contains the Management token) — added automatically by `localess login`
.localess/credentials.json

# Commit generated types so the whole team benefits from type safety;
# only exclude if types are regenerated in CI:
# .localess/localess.d.ts
```

---

## Files Written by the CLI

| File                                | Created by               | Permissions          | Purpose                                              |
|-------------------------------------|--------------------------|----------------------|------------------------------------------------------|
| `.localess/credentials.json`        | `localess login`         | `0o600` (owner only) | Persisted auth credentials                           |
| `.localess/localess.d.ts`           | `localess type generate` | Standard             | Generated TypeScript types (path via `-p, --path`)   |
| `schemas/<kebab-case-id>.ts`, `schemas/index.ts` | `localess schema pull` | Standard       | Generated `@localess/schema` definitions (dir via `-p, --path`; each file starts with the pull marker comment) |
| `.gitignore` (appends `.localess`)  | `localess login`         | Standard             | Keeps credentials out of version control             |

---

## API Errors and Retries

- Network errors and `5xx` responses are retried 3 times with a 500 ms delay (each retry is a `--verbose` line) before the command fails, except a `503` with `Retry-After` (the space is being imported, or its import failed), which is reported at once.
- Any non-OK response is rendered as a boxed error (`Localess API Error — <method>`) with `Status`, optional `Code`, the request `URL` (never carries the token), and a `Hint`, then the command exits `1`. `401` hints explain that a Management token (`mgt_…`) is needed, point at the credentials (env vars or `.localess/credentials.json`) and link to the space's token settings page; `403` hints link there too. A bare `404` points at the origin, the space ID or a platform older than 5.0.0.
- No connection after the retries: one line, `Can't reach <origin>: <reason>. Tried 4 times; check the origin and your network.`
- Colors follow the stream they are printed to (stdout or stderr): off when it isn't a TTY, or when `NO_COLOR` is set.

---

## Best Practices

1. **Use environment variables in CI/CD** — set `LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN` as secrets. No `login` command needed.

2. **Always dry-run before pushing translations** in automated scripts: add `--dry-run` first, inspect the output, then run without it.

3. **Commit generated types** (`.localess/localess.d.ts`) to your repo so the whole team benefits from type safety without running the CLI.

4. **Re-run `type generate` after any schema change** in the Localess CMS to keep types in sync.

5. **Use `add-missing` strategy (default)** for initial import of translations; switch to `update-existing` when syncing copy changes.

6. **Never commit `.localess/credentials.json`** — `localess login` automatically adds `.localess` to `.gitignore`, so credentials are protected out of the box.

7. **Keep the Management token secret** — it can push schemas and translations. Store it in CI secrets or `.localess/credentials.json`, never in a website's code; sites use public or preview tokens instead.

8. **Gate CI on drift, not on push** — `translation diff` and `schema diff` exit `1` when local and remote differ, so use them as read-only checks in pull-request pipelines and reserve `push` for a trusted branch.

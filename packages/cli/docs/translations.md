# Translations: `translation push`, `pull` and `diff`

**A push does not change your site.** Localess keeps the stored translations and the published ones apart. These commands read and write the
stored ones; a site reads the published ones. After a push, someone clicks **Publish** on the space's Translations page: the CLI cannot
publish yet. Until the first publish, a site with a Public token gets a 404 for its translations. A client with a Preview token and
`version: 'draft'` reads the stored ones at once.

## `localess translation push <locale>`

Compare a local JSON translation file with what Localess stores, then send one kind of change. The CLI reads the space's keys (and, for
`update-existing`, the locale's stored values) through the Management API, works out which keys the selected `--type` acts on, and sends
only those. The server answers `{ message, keys, skipped }`: `keys` were written; `skipped` were sent but not written because Localess
changed since the read (a key created meanwhile, a value already equal). Output: the server's message (`1 key created`), the keys as
`+`/`~`/`-` lines, any skipped keys; `No translations to add for locale "en".` when there is nothing to do. It does not print a full diff;
use `translation diff` for that.

`update-existing` and `delete-missing-key` list the keys and prompt for confirmation (skip with `-y, --yes`); declining prints `Aborted.`
and exits `1`. Without a terminal to answer in, as in CI or with the input in a pipe, they stop at once and exit `1`. `add-missing` never
prompts. `--dry-run` prints what would change and sends nothing — there is no server-side dry run.

Before any request the CLI refuses, naming what it found: a file that is not a JSON object; an empty or non-string value (Localess stores
neither, and no strategy clears a value; in a `nested` file too, where a number or `null` is not turned into text); a value over 10,000
characters; and for `delete-missing-key` a file with no keys, which would delete every key, `--yes` or not.

Then it reads the space: a `<locale>` the space doesn't have is refused with exit `1`, naming the space's locales, whatever the `--type`,
with `--dry-run` too and even when there is nothing to change. `delete-missing-key` also stops when Localess doesn't send the space's
default locale.

Once it knows the change, and before it sends any of it, it refuses: for `add-missing`, new keys outside the key rule (a letter first, then
letters, digits, `-`, `_` or `.`, ending in a letter or digit, at most 150 characters); a change over 5 MB or of more than 99,998 keys,
Localess's limits for one request (push the file in parts).

`delete-missing-key` deletes keys **from every locale**, so it runs only with the space's default locale; any other `<locale>` is refused
before any key is read, naming the default locale. It deletes only keys that have a value in the default locale: `pull` leaves a key with no
value there out of the file (one created by `push de`, say), so its absence says nothing. With `-f nested` it also keeps a key that is the
parent of a key in the file (`button` beside `button.save`), which a nested file can't hold. Kept keys are listed as not deleted; remove
them in Localess if they are unused.

```bash
npx @localess/cli translation push <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                           |
| ---------- | ------------------------------------- |
| `<locale>` | A locale of the space: `en`, `pt-BR`… |

**Options:**

| Flag                    | Default       | Description                                                                |
| ----------------------- | ------------- | -------------------------------------------------------------------------- |
| `-p, --path <path>`     | required      | Path to the translations JSON file                                         |
| `-f, --format <format>` | `flat`        | File format: `flat` or `nested`                                            |
| `-t, --type <type>`     | `add-missing` | Update strategy: `add-missing`, `update-existing` or `delete-missing-key`  |
| `--dry-run`             | `false`       | Print what would change and send nothing (no confirmation prompt)          |
| `-y, --yes`             | `false`       | Skip the confirmation prompt of `update-existing` and `delete-missing-key` |
| `-v, --verbose`         | `false`       | Print every connection and file action to stderr                           |

**Update Strategies:**

| Strategy             | Behaviour                                                                                                                                                                                                                                                                             | Confirmation                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `add-missing`        | Creates the file's keys that Localess lacks, with their `<locale>` value. A key Localess has is left alone, even without a `<locale>` value — safe for unattended CI                                                                                                                  | Never                                                   |
| `update-existing`    | Sets `<locale>`'s value of keys Localess has, where it differs or is missing — **overwrites any edits made in Localess since your last pull**. A file pulled with CLI 4.x or from the CDN API holds the default locale's text where `<locale>` had none: pull again before pushing it | Prompted (unless `-y`/`--dry-run`, or nothing differs)  |
| `delete-missing-key` | Deletes keys Localess has that the file lacks, **in every locale**. Default locale only                                                                                                                                                                                               | Prompted (unless `-y`/`--dry-run`, or nothing is stale) |

**File Formats:**

_Flat (default):_

```json
{
  "common.submit": "Submit",
  "nav.home": "Home",
  "errors.required": "This field is required"
}
```

_Nested (automatically flattened before uploading):_

```json
{
  "common": { "submit": "Submit" },
  "nav": { "home": "Home" }
}
```

**Examples:**

```bash
# Basic push — add missing translations only
npx @localess/cli translation push en --path ./locales/en.json

# Update existing translations (don't add new) — prompts for confirmation
npx @localess/cli translation push de --path ./locales/de.json --type update-existing

# Same, but skip the confirmation prompt (e.g. scripted/CI use)
npx @localess/cli translation push de --path ./locales/de.json --type update-existing --yes

# Delete keys absent from the default locale's file, in every locale — prompts for confirmation
npx @localess/cli translation push en --path ./locales/en.json --type delete-missing-key

# Print what would change, send nothing
npx @localess/cli translation push fr --path ./locales/fr.json --dry-run

# Push nested-format translations
npx @localess/cli translation push de --path ./locales/de.json --format nested
```

## `localess translation pull <locale>`

Download the translations Localess stores for one locale, published or not, to a local JSON file. Keys are sorted alphabetically
(recursively for `nested`) so output is stable and git-diff-friendly.

Only the values stored for `<locale>` are written: a key with no value in it is left out, so the file can be edited and pushed back. (Sites
read the CDN API, which fills such gaps from the default locale; `pull` no longer gives that file — `--draft` and `--raw` were removed in
5.0.0.) A locale the space doesn't have is refused (Localess answers `400`). An app that reads these files for its text fills the gaps
itself: merge the file over the default locale's, or set a fallback locale in its i18n library.

```bash
npx @localess/cli translation pull <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                           |
| ---------- | ------------------------------------- |
| `<locale>` | A locale of the space: `en`, `pt-BR`… |

**Options:**

| Flag                    | Default  | Description                                                                                                                                                                                                                      |
| ----------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-p, --path <path>`     | required | Output file path                                                                                                                                                                                                                 |
| `-f, --format <format>` | `flat`   | File format: `flat` or `nested`. In `nested`, a key that is also the parent of other keys (`button` beside `button.save`) keeps its child keys; its own value is left out and listed in a warning. Use `flat` to keep every key. |
| `-v, --verbose`         | `false`  | Print every connection and file action to stderr                                                                                                                                                                                 |

**Examples:**

```bash
# Pull as flat JSON
npx @localess/cli translation pull en --path ./locales/en.json

# Pull as nested JSON
npx @localess/cli translation pull de --path ./locales/de.json --format nested

# Pull German values, edit, push the changes back
npx @localess/cli translation pull de --path ./locales/de.json
npx @localess/cli translation push de --path ./locales/de.json --type update-existing
```

## `localess translation diff <locale>`

Read-only comparison between a local translations file and the space — groups keys into `Only in file`/`Different`/`Only in Localess`
sections (color-coded, git-diff style `+`/`~`/`-` symbols; the labels are direction-neutral, since the same difference means "push would add
it" or "pull would remove it"). `unchanged` keys are collapsed into a single count by default (`--all` to list them) so drift stays visible
even with thousands of translations. Exits `1` if anything differs, `0` when everything is `unchanged`, and `2` when the comparison failed
(not logged in, a file that cannot be read, an API or network error): run it on a schedule to catch edits made in the app; on pull requests,
use `push --dry-run` ([ci.md](ci.md#which-check-runs-when)). Compares against the values stored for the locale — exactly what `push` acts
on. A locale the space doesn't have is refused (Localess answers `400`). Does not modify anything; use `push` to apply changes.

```bash
npx @localess/cli translation diff <locale> --path <file> [options]
```

**Arguments:**

| Argument   | Description                           |
| ---------- | ------------------------------------- |
| `<locale>` | A locale of the space: `en`, `pt-BR`… |

**Options:**

| Flag                    | Default  | Description                                      |
| ----------------------- | -------- | ------------------------------------------------ |
| `-p, --path <path>`     | required | Path to the local translations file              |
| `-f, --format <format>` | `flat`   | File format: `flat` or `nested`                  |
| `-a, --all`             | `false`  | Also print unchanged keys                        |
| `-v, --verbose`         | `false`  | Print every connection and file action to stderr |

**Examples:**

```bash
# Compare a local file against the space (exits 1 on drift)
npx @localess/cli translation diff en --path ./locales/en.json

# Also list unchanged keys
npx @localess/cli translation diff en --path ./locales/en.json --all

# Scheduled drift check: changes made in the app (not a pull-request check)
- run: npx @localess/cli translation diff en --path ./locales/en.json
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

When nothing differs the report ends with `In sync.` instead. Sections are printed in the order `Only in file`, `Different`,
`Only in Localess`, then `Unchanged` (only with `--all`); empty sections are omitted.

## Syncing translations: which direction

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

### A file from translators: fill the gaps, keep the edits

No strategy does this alone: `add-missing` skips every key the space has, even one with no value in the locale, and `update-existing` also
overwrites values editors changed in Localess. Remove from the file the keys that already have a value in Localess, then push what is left:

```bash
# What Localess has for French (flat: { "nav.about": "…" })
npx @localess/cli translation pull fr --path fr.localess.json
# Keep the keys of the translators' file that have no French value yet
node -e "const fs = require('fs'); const [file, stored] = process.argv.slice(1).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))); for (const key in stored) delete file[key]; fs.writeFileSync('fr.gaps.json', JSON.stringify(file, null, 2))" fr.agency.json fr.localess.json
# Fill keys the space has, then create the keys it lacks
npx @localess/cli translation push fr --path fr.gaps.json --type update-existing --dry-run
npx @localess/cli translation push fr --path fr.gaps.json --type update-existing --yes
npx @localess/cli translation push fr --path fr.gaps.json --type add-missing
```

The filter works on flat files: for a nested translators' file, filter it with a recursive script and push it with `-f nested`. Delete the
helper files afterwards.

### Renaming or removing a key

**Removing** a key from the default locale's file and running `delete-missing-key` deletes it, with its value, in every locale. Nothing
restores a deleted value, so read the dry run first:

```bash
npx @localess/cli translation push en --path src/locales/en.json --type delete-missing-key --dry-run
npx @localess/cli translation push en --path src/locales/en.json --type delete-missing-key --yes
```

**Renaming** is a removal plus a new key to Localess: done that way, every other locale loses its value. To rename `cart.checkout` to
`cart.proceed` and keep them:

```bash
# 1. Each other locale's values; rename cart.checkout to cart.proceed in these files
npx @localess/cli translation pull fr --path fr.localess.json
npx @localess/cli translation pull de --path de.localess.json
# 2. Create cart.proceed from the renamed source file
npx @localess/cli translation push en --path src/locales/en.json --type add-missing
# 3. Give it each locale's value: the files were just pulled, so only the renamed key differs
npx @localess/cli translation push fr --path fr.localess.json --type update-existing --dry-run
npx @localess/cli translation push fr --path fr.localess.json --type update-existing --yes
#    (the same for de)
# 4. Delete cart.checkout everywhere
npx @localess/cli translation push en --path src/locales/en.json --type delete-missing-key --dry-run
npx @localess/cli translation push en --path src/locales/en.json --type delete-missing-key --yes
```

Run the steps close together: an edit made in Localess between the pull and step 3 is overwritten. Add `-f nested` to every command for
nested files. Delete the pulled files afterwards.

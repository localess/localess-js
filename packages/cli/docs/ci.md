# CI/CD and the local workflow

In CI, set `LOCALESS_ORIGIN`, `LOCALESS_SPACE` and `LOCALESS_TOKEN` (all three, or the CLI falls back to `.localess/credentials.json`); no
`localess login` step is needed. In GitHub, create:

| Name              | Kind                 | Holds                                               |
| ----------------- | -------------------- | --------------------------------------------------- |
| `LOCALESS_TOKEN`  | Secret               | a Management token (`mgt_…`)                        |
| `LOCALESS_ORIGIN` | Variable (or secret) | the Localess origin, e.g. `https://cms.example.com` |
| `LOCALESS_SPACE`  | Variable (or secret) | the space ID                                        |

Put `env:` on the job, so every step that calls Localess gets all three. Install the project's dependencies with `npm ci` and run the CLI
with `npx @localess/cli`, so CI uses the version in your lockfile.

## Which check runs when

Each check fits one moment, depending on who owns the file:

| When            | Code owns it (schemas as code, the source-language file)                                   | Localess owns it (schemas made in the app)                                                |
| --------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Pull request    | `tsc --noEmit`, `schema validate`, `schema push --dry-run`, `translation push … --dry-run` | `git ls-files --error-unmatch`, `type generate`, then `git diff --exit-code` on the types |
| Merge to `main` | `schema push`, `translation push`                                                          | none                                                                                      |
| On a schedule   | `schema diff`, `translation diff`: changes editors made in the app                         | the same pull-request check                                                               |

Do not run `schema diff` or `translation diff` on pull requests for files the code owns. They exit `1` on any difference, so every pull
request that changes a schema or adds a key fails until it is merged and pushed, and so does a space with schemas or keys made only in the
app. A `--dry-run` push fails only on what Localess would refuse, and when `schema push` would have to ask: content leaves the website, old
translations come back, or values no longer fit their field.

## Check a pull request

```yaml
# .github/workflows/localess-check.yml
name: Localess check

on: pull_request

jobs:
  check:
    runs-on: ubuntu-latest
    env:
      LOCALESS_ORIGIN: ${{ vars.LOCALESS_ORIGIN }}
      LOCALESS_SPACE: ${{ vars.LOCALESS_SPACE }}
      LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - run: npm ci
      # Schemas as code: compile errors first (the CLI loads schema files without type-checking),
      # then the authoring rules, then what Localess would refuse. Sends nothing.
      # tsc checks only the files tsconfig.json includes: `schemas` must be in its `include`.
      - run: npx tsc --noEmit
      - run: npx @localess/cli schema validate ./schemas/index.ts
      - run: npx @localess/cli schema push ./schemas/index.ts --dry-run
      # The source-language file: what a push would do. Sends nothing (add -f nested for a nested file).
      - run: npx @localess/cli translation push en --path src/locales/en.json --dry-run
      # Types generated from a space whose schemas are made in the app: the committed file is current.
      # ls-files fails when it was never committed, which `git diff` does not notice.
      - run: git ls-files --error-unmatch .localess/localess.d.ts
      - run: npx @localess/cli type generate
      - run: git diff --exit-code .localess/localess.d.ts
```

Keep the steps that match your project: the schema steps when schemas are code, the types steps when they are not. Pull requests from forks
get no secrets, so the steps that call Localess fail there; skip the job for them
(`if: github.event.pull_request.head.repo.full_name == github.repository`) if you accept forks.

## Push on merge to `main`

```yaml
# .github/workflows/localess-push.yml
name: Localess push

on:
  push:
    branches: [main]
    paths:
      - 'schemas/**'
      - 'src/locales/en.json'

jobs:
  push:
    runs-on: ubuntu-latest
    env:
      LOCALESS_ORIGIN: ${{ vars.LOCALESS_ORIGIN }}
      LOCALESS_SPACE: ${{ vars.LOCALESS_SPACE }}
      LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - run: npm ci
      # Only if the project keeps files written by `schema pull`: refresh them so the push does not
      # revert schemas edited in the app.
      # - run: npx @localess/cli schema pull --path ./schemas
      - run: npx @localess/cli schema push ./schemas/index.ts
      - run: npx @localess/cli translation push en --path src/locales/en.json
```

**`schema push` stops this job when content would leave the website:** a field deleted or renamed, a block taken off a field, an enum value
gone, while documents still use it. The pull request's `--dry-run` lists the same documents and fails too, before the merge. Move their
content first and [deprecate what goes](schemas.md#renaming-or-removing-a-field) meanwhile, or, when the loss is on purpose, run the push by
hand with `--accept-data-loss` before you merge. Adding that here would turn the check off for every push.

**A schema you took out of the code stays in Localess.** Add `--delete-schemas-not-in-code` to this job to delete it once it is `deprecated`
in Localess and nothing uses it. Without a terminal nothing else is deleted, and what is kept does not fail the job
([schemas.md](schemas.md#schemas-that-are-not-in-your-code)). Leave it out when several repositories push to one space.

**The pushed translations are not on the site yet**: someone has to click Publish on the Translations page in Localess
([translations.md](translations.md)).

The translation push uses `add-missing`, which never prompts and only creates keys: an English value changed in the file and a key removed
from it do not reach Localess. Those need `update-existing` and `delete-missing-key`, which overwrite and delete (in every locale), so do
not run them on every merge. Run them by hand, or from a manual workflow that shows the dry run first and sends only when asked:

```yaml
# .github/workflows/localess-translations-sync.yml
name: Localess translations sync

on:
  workflow_dispatch:
    inputs:
      type:
        description: Update strategy
        type: choice
        options: [update-existing, delete-missing-key]
      confirm:
        description: Send the changes (leave off to see the dry run only)
        type: boolean
        default: false

jobs:
  sync:
    runs-on: ubuntu-latest
    env:
      LOCALESS_ORIGIN: ${{ vars.LOCALESS_ORIGIN }}
      LOCALESS_SPACE: ${{ vars.LOCALESS_SPACE }}
      LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
      TYPE: ${{ inputs.type }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - run: npm ci
      - run: npx @localess/cli translation push en --path src/locales/en.json --type "$TYPE" --dry-run
      - if: inputs.confirm
        run: npx @localess/cli translation push en --path src/locales/en.json --type "$TYPE" --yes
```

A renamed key needs more than `delete-missing-key`, or the other locales lose its values:
[translations.md](translations.md#renaming-or-removing-a-key).

## Catch changes made in the app

Editors can change schemas and translations in Localess between pushes. A scheduled `diff` reports them; here a failing job is the point:

```yaml
# .github/workflows/localess-drift.yml
name: Localess drift

on:
  schedule:
    - cron: '0 6 * * *'

jobs:
  drift:
    runs-on: ubuntu-latest
    env:
      LOCALESS_ORIGIN: ${{ vars.LOCALESS_ORIGIN }}
      LOCALESS_SPACE: ${{ vars.LOCALESS_SPACE }}
      LOCALESS_TOKEN: ${{ secrets.LOCALESS_TOKEN }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - run: npm ci
      - run: npx @localess/cli schema diff ./schemas/index.ts
      - run: npx @localess/cli translation diff en --path src/locales/en.json
```

A failed run means one of two things: exit `1` is a change made in the app (pull it, or push the file over it), exit `2` is a broken check
(token, network, a file that cannot be read). The job log shows which.

## Pull translations at build time

When Localess owns the translations, pull them before the build instead of committing them:

```yaml
- run: npx @localess/cli translation pull de --path src/locales/de.json
- run: npm run build
```

The file holds the stored values, those not published yet included: a build can go live with text nobody has published. To build with
published text only, fetch it with `client.getTranslations()` and a Public token instead.

It holds only the values stored for that locale; keys nobody translated are left out (see
[translations.md](translations.md#localess-translation-pull-locale)).

## Local workflow

```bash
# 1. Authenticate once
npx @localess/cli login

# 2. Pull latest translations
npx @localess/cli translation pull en --path ./src/locales/en.json

# 3. Edit translations locally...

# 4. Push back (dry-run first)
npx @localess/cli translation push en --path ./src/locales/en.json --dry-run
npx @localess/cli translation push en --path ./src/locales/en.json

# 5. Generate types after schema changes in Localess
npx @localess/cli type generate

# 6. Or manage schemas in code: pull once, edit, validate, diff, push
npx @localess/cli schema pull --path ./schemas
npx @localess/cli schema validate ./schemas/index.ts
npx @localess/cli schema diff ./schemas/index.ts
npx @localess/cli schema push ./schemas/index.ts --dry-run
npx @localess/cli schema push ./schemas/index.ts
```

# `@localess/cli`: guide for coding agents

The `localess` command line for the Localess headless CMS: it syncs translations, generates TypeScript
types from schemas, keeps schemas as code, and writes these agent docs into a project. This guide and
the `docs/` folder next to it ship with the package, so they describe the installed version. Prefer them
to what you remember: 5.0.0 changed the token, the API and several commands. Paths in this file, such
as `docs/setup.md`, are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the command

| To | Run |
|---|---|
| Log in on a machine (CI uses environment variables instead) | `npx @localess/cli login` |
| Send a translation file to Localess | `translation push <locale> -p <file> [-t <strategy>]` |
| Write Localess's translations for a locale to a file | `translation pull <locale> -p <file>` |
| Catch changes made in the app (on a schedule; exit `1` on any difference) | `translation diff`, `schema diff` |
| Type app code with the space's schemas | `type generate` |
| Keep schemas as code with `@localess/schema` | `schema pull`, `schema validate`, `schema push` |
| Copy Localess agent docs into a project's `AGENTS.md` | `agents-md` |

The binary is `localess`; `npx @localess/cli <command>` runs it without a global install. Translation
commands read and write flat JSON (`{ "nav.about": "…" }`); add `-f nested` for nested objects.

## Rules

- **It takes a Management token (`mgt_…`) only, and that token is a secret.** It can change schemas
  and translations: keep it in CI secrets or `.localess/credentials.json` (git-ignored by `login`),
  never in app code. A website's Public or Preview token gets `401` here.
- **In CI, set all three of `LOCALESS_ORIGIN`, `LOCALESS_SPACE`, `LOCALESS_TOKEN`**, or the CLI falls
  back to the credentials file. The variable is `LOCALESS_SPACE`, not `LOCALESS_SPACE_ID`.
- **It needs Node.js 24.15.0+ and Localess 5.0.0+, 5.4.0+ for `schema` and `type generate`.** For Localess 4.x use `@localess/cli@4`.
- **Run a push with `--dry-run` first.** `schema push` lists content that would leave the website and asks;
  in CI it stops. Never add `--accept-data-loss` unless the user agreed to lose what it lists; to move content first, set
  `deprecated: true` on the field, enum value or schema; `schema diff` says when nothing
  uses it any more (`docs/schemas.md`). A schema in use is never deleted; `--delete-schemas-not-in-code` deletes unused ones
  the code lacks. A push of older code also takes `deprecated` marks set in the app off again: it warns, so pull
  or add them first. For translations,
  `update-existing` overwrites edits made in Localess since the
  last pull; `delete-missing-key` deletes keys from every locale and runs only with the default locale.
  Both prompt unless `--yes`. `add-missing` (the default) is safe unattended, but it only creates keys
  the space lacks: it never fills a missing value of a key Localess has (`docs/translations.md`).
  Renaming a key loses its other locales' values unless you follow `docs/translations.md`.
- **A translation push changes no site** until someone clicks Publish on the Translations page: tell the
  user, the CLI cannot do it.
- **`translation pull` writes the values stored for that locale**, unpublished ones too, with no fallback
  to the default locale, so the file can be pushed back.
- **Commit `.localess/localess.d.ts`; never commit `.localess/credentials.json`.** `login` git-ignores
  all of `.localess`, so add the types once with `git add -f`. Rerun `type generate` after a schema
  changes in the app; with a `schemas/` folder, pulled or written by hand, infer types instead.
- **stdout is the result only**; warnings, errors and `-v` lines go to stderr. Commands exit `1` on an
  error; `diff` exits `1` on a difference and `2` on an error.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/setup.md` | install; the token; `login` / `logout`; credentials and environment variables; the version and update checks; output and `--verbose`; API errors; files the CLI writes |
| `docs/translations.md` | push, pull or diff translations; update strategies; flat and nested files; which direction to sync |
| `docs/types.md` | generate types; what the generated file contains; use it in app code |
| `docs/schemas.md` | validate, pull, diff or push schemas defined with `@localess/schema` |
| `docs/ci.md` | run the CLI in CI: which check on pull requests, on merge, on a schedule; the local workflow |
| `docs/agents-md.md` | write the Localess block into a project's `AGENTS.md`; its options |

# ADR 014 — Agent documentation ships as `AGENTS.md` plus `docs/` in each package

**Status:** Accepted; `@localess/react` (the pilot), `@localess/cli`, `@localess/schema`, `@localess/client`, `@localess/vue`,
`@localess/nuxt`, `@localess/angular`, `@localess/svelte`, `@localess/astro`, `@localess/richtext`, `@localess/live-preview` and
`@localess/model` have migrated: every package, and their `SKILL.md` was removed in 5.0.0 **Date:** 2026-12-18 **Applies to:** every
published package, `@localess/cli` (`localess agents-md`), and CI

## Context

Until 5.x each package shipped one `SKILL.md` (65 to 834 lines) as its documentation for coding agents. It did not do the job:

- **Agents do not find it.** An agent reads the project's own `AGENTS.md` or `CLAUDE.md`, and its file search skips `node_modules`. Three
  package READMEs (`cli`, `client`, `react`) said "most agents automatically read `SKILL.md`", which is not true for a file inside a
  dependency; a user had to add `@node_modules/@localess/<pkg>/SKILL.md` to their own instructions by hand.
- **A skill is loaded only when the agent decides to.** Even registered as a skill, it is a choice the agent can miss. Vercel measured this
  on Next.js 16 APIs that models were not trained on: a docs skill passed 53% of the evals (it was not invoked in 56% of cases), the same
  skill plus an instruction to use it 79%, and an 8 KB index of the doc files placed in `AGENTS.md` itself 100%.
- **It is all or nothing.** One file mixed the overview, the rules that matter most (which token goes where), and the full reference.
  React's was 834 lines.
- **It duplicated `docs/<pkg>.md`, and the copies drifted.** React's `SKILL.md` sent the reader to sections of `docs/react.md`, which is not
  in the tarball, so a downstream agent could not follow it.

Next.js ships its docs at `node_modules/next/dist/docs/` and writes an index into the project's `AGENTS.md`; Analog ships
`node_modules/@analogjs/platform/AGENTS.md`. Both keep the docs matched to the installed version with no network call.

## Decision

1. **Every package ships `AGENTS.md` at its root.** It has a short intro for reading it on its own (what the package is; that its paths are
   relative to the file; that contributors to the package follow its `CONTRIBUTING.md` and the root `CLAUDE.md` instead, since a coding
   agent working in this repository reads the file too), then, from its first `## ` heading: which entry point to import for which job, the
   rules that differ from what a model learned, and an index of its `docs/` files with one line on what each answers. Paths in the index are
   in code spans (`` `docs/setup.md` ``), so the CLI can rewrite them. The part from the first `## ` on has a budget of **4096 bytes**,
   because it is copied into every user's project (decision 3).
2. **The user-facing reference lives in `packages/<pkg>/docs/*.md` and ships with the package.** One topic per file. Links between them are
   relative and resolve inside the tarball. It is the package's full API reference. The repo's `docs/<pkg>.md` keeps contributor material
   (internals, import boundaries, build notes) and links to the package docs. The README is the package's npm home page, so it stays a
   complete overview: install, a quick start, working examples, and a table linking each `docs/` file. It is kept consistent with `docs/`,
   and CI checks its links into the package.
3. **`localess agents-md` copies each package's rules and index into the project's `AGENTS.md`.** Pointing the project at the package's
   `AGENTS.md` would leave the agent two hops and a choice, the setup that scored 79%, not 100%. So the command writes a managed block
   (`<!-- BEGIN:localess-agent-rules -->` … `<!-- END:localess-agent-rules -->`) with, for each installed `@localess/*` dependency, its
   `AGENTS.md` from the first `## ` on: headings two levels deeper under ``### `@localess/<pkg>` <version>``, and `docs/` paths rewritten to
   paths relative to the project's `AGENTS.md` (`node_modules/@localess/react/docs/setup.md`). A package that has not migrated gets a line
   pointing at its `SKILL.md`. It also makes Claude Code, which reads `CLAUDE.md` and not `AGENTS.md`, load the file: it creates `CLAUDE.md`
   with `@AGENTS.md`, or adds that line to an existing one (`--no-claude-md` skips this). `--check` exits 1 when the block does not match
   the installed packages, for CI after an upgrade; `--remove` takes the block out. It runs only when the user runs it
   (`npx @localess/cli agents-md`), never as a side effect of `install`, `dev` or `build`: the block `next dev` wrote ended up in this
   repo's root `AGENTS.md`, telling every agent to read Next.js docs before any change.
4. **`SKILL.md` becomes a redirect through 5.x and is removed in 6.0.0.** It has no frontmatter (it is not a skill), points to `AGENTS.md`
   with an `@AGENTS.md` line so existing `@node_modules/@localess/<pkg>/SKILL.md` imports keep working, and tells the reader to run
   `npx @localess/cli agents-md`, which warns about such lines. A skill comes back only for a task worth one ("migrate from v4"), as
   `skills/<task>/SKILL.md` in the Agent Skills format. _Amended 2026-12-21:_ the redirects were removed in 5.0.0 instead, since 5.0.0 is a
   major release and may break. An `@node_modules/@localess/<pkg>/SKILL.md` import of a migrated package now names a missing file;
   `npx @localess/cli agents-md` still names such lines, so the user can remove them.
5. **CI checks what ships.** `scripts/verify-agent-docs.mjs` runs on every package with an `AGENTS.md`, after the build: the budget; no `@`
   starting a word outside code in `AGENTS.md` (Claude Code would read it as an import); every relative link and anchor resolves to a
   shipped file; every `docs/` file is in the index and every index entry exists; every subpath export is named; every name each entry
   point's `.d.ts` exports appears in the docs, except those of a package it re-exports whole (`export * from`), which that package
   documents; `files` publishes `AGENTS.md` and `docs` (`ng-package.json`'s `assets`, for `@localess/angular`, read from its `dist/`).
   `scripts/verify-doc-examples.mjs` (`npm run test:docs`, added 2026-12-24) type-checks every code example of the docs, READMEs and
   `UPGRADING.md` with its framework's own checker, against the built packages. `scripts/pack-smoke-test.mjs` requires `AGENTS.md` and every
   `docs/*.md` in a migrated package's tarball, and `SKILL.md` in one that has not migrated.

## Consequences

- In a project that ran the command, every session starts with each package's rules and doc index, and the agent opens only the doc a task
  needs. The docs match the installed version.
- The block is a copy, so it goes stale on upgrade until the command runs again. The block's heading carries each version, and `--check` in
  the user's CI catches it.
- A project's `AGENTS.md` grows by up to about 4 KB per package with an `AGENTS.md`, and a line per package without. A project typically has
  two or three `@localess/*` packages.
- A framework package's `AGENTS.md` must stand alone: `@localess/nuxt` users may never install `@localess/vue` directly, so docs name other
  packages, never link to them by relative path.
- A public API change updates `packages/<pkg>/docs/`, and `AGENTS.md` when it changes a rule or the index (CLAUDE.md rule 6). The export
  check fails the build until a new export is documented.
- Tarballs grow by the docs: 42 KB for React, 36 KB for the CLI, 21 KB for the schema package, 37 KB for the client (whose `SKILL.md` shrank
  by 27 KB), 34 KB for Vue (16 KB), 31 KB for Nuxt (6 KB), 43 KB for Angular (31 KB), 30 KB for Svelte (12 KB), 39 KB for Astro (17 KB), 23
  KB for rich text (8 KB), 19 KB for live preview (5 KB), 21 KB for the model (7 KB).
- Packages migrate one at a time. `@localess/angular` publishes from `dist/`, so it lists `AGENTS.md` and `docs/**/*.md` in
  `ng-package.json`'s `assets` instead of `files`.

## Validation

Both designs were reviewed by Claude Fable 5.2 before implementation, and the React docs were tested by Fable acting as a downstream agent,
given only the shipped files and six tasks with known answers. The first run found 25 gaps (no mention of Preview tokens or
`version: 'draft'` for the Visual Editor, examples without `resolveLink: true` so `findLink` failed, contradicting entry-point advice for
App Router `'use client'` files, an undocumented export), which were fixed; the index sent it to the right file first time in five of six
tasks.

## Alternatives considered

- **Keep `SKILL.md` and fix the README.** Leaves loading to the agent's judgment, the failure Vercel measured, and keeps one long file per
  package.
- **Point the project's `AGENTS.md` at each package's `AGENTS.md`.** Smaller and never stale, but two hops and a choice for the agent.
  Rejected for decision 3; it remains the fallback line for packages that have not migrated.
- **Inline the full docs into the project's `AGENTS.md`.** Every session pays for every package's docs, used or not.
- **TanStack Intent.** Ships skills in npm packages and wires them with its own CLI. It still relies on the agent choosing a skill, and adds
  a tool to the user's setup. Task skills added later can follow its layout.
- **`llms.txt` on the website.** Needs network access and serves the latest docs, not the installed version.

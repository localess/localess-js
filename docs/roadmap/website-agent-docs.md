# Update the website's AI-agents sections for 5.0.0

**Status:** Backlog (not started) · **Spans:** the Localess website, outside this repo, so it has no platform F-number **Recorded:**
2026-12-21, from the review of the README links to [localess.app](https://localess.app/docs).

## Problem

The framework guides on localess.app still describe the agent docs of 4.x. Ten sections say "This package ships a `SKILL.md`" and ask users
to add an `@node_modules/@localess/<pkg>/SKILL.md` line to their `AGENTS.md`:

| Package                                                                                      | Sections                                  |
| -------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `@localess/react`                                                                            | 3 (Next.js, React Router, TanStack Start) |
| `@localess/angular`                                                                          | 2 (Angular, AnalogJS)                     |
| `@localess/client`, `@localess/cli`, `@localess/astro`, `@localess/nuxt`, `@localess/svelte` | 1 each                                    |

Counted on 2026-12-21 in `https://localess.app/llms-full.txt`.

Since 5.0.0 no package ships a `SKILL.md` ([ADR 014](../decisions/014-agent-docs-in-packages.md)), so after the release:

- the line those sections ask for imports a file that does not exist, and `localess agents-md` warns about it;
- their links to `github.com/localess/localess-js/blob/main/packages/<pkg>/SKILL.md` give a 404 once `dev` is merged into `main`.

The package READMEs now link each package's guide on the site, so readers arrive there from npm.

## Proposal

Where the website's source lives, when 5.0.0 is released:

1. Replace each section with what the package READMEs say under "AI coding agents": the package ships `AGENTS.md` and `docs/`, and
   `npx @localess/cli agents-md` copies them into the project's `AGENTS.md`; a leftover `@node_modules/@localess/<pkg>/SKILL.md` line should
   be removed.
2. Link `AGENTS.md` (`blob/main/packages/<pkg>/AGENTS.md`) instead of `SKILL.md`.
3. Add the `agents-md` command to the CLI guide (`/docs/cli`), which lists login, logout, schema, translations and types.

Afterwards, search `llms-full.txt` for `SKILL.md` again: no match should remain.

# @localess/schema: this guide has moved

The agent guide of `@localess/schema` is now `AGENTS.md`, next to this file, with topic files in
`docs/`. This file only points there, and is removed in 6.0.0.

@AGENTS.md

To load it in every session, run `npx @localess/cli agents-md` in your project: it copies the rules
and doc index of each installed `@localess/*` package into your `AGENTS.md`, so an
`@node_modules/@localess/schema/SKILL.md` line in your `AGENTS.md` or `CLAUDE.md` can go.

# Agent docs: `localess agents-md`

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

In CI, `npx @localess/cli agents-md --check` (after `npm ci`) fails when the block does not match the installed `@localess/*` packages: one
was added, removed or upgraded without rerunning the command, or `AGENTS.md` is missing. It compares only the managed block; text outside it
and `CLAUDE.md` are not checked.

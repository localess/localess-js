# Localess JavaScript/TypeScript SDK

This file is a redirect stub. The authoritative project reference has moved to `docs/`.

## Package Reference

| Document | Contents |
|---|---|
| [docs/index.md](docs/index.md) | Overview, hard rules, build & test, code style |
| [docs/model.md](docs/model.md) | `@localess/model` — shared domain-model types |
| [docs/client.md](docs/client.md) | `@localess/client` — initialization, API methods, caching, types |
| [docs/richtext.md](docs/richtext.md) | `@localess/richtext` — model, HTML renderer, overrides, fixtures, per-framework usage |
| [docs/live-preview.md](docs/live-preview.md) | `@localess/live-preview` — Visual Editor bridge, sync controller, editable attributes |
| [docs/schema.md](docs/schema.md) | `@localess/schema` — contributor notes; the user-facing reference is `packages/schema/docs/` |
| [docs/react.md](docs/react.md) | `@localess/react` — contributor notes; the user-facing reference is `packages/react/docs/` |
| [docs/angular.md](docs/angular.md) | `@localess/angular` — providers, components, directives, pipes, services, sync |
| [docs/vue.md](docs/vue.md) | `@localess/vue` — plugin, components, composables, Vite plugin, SSR |
| [docs/nuxt.md](docs/nuxt.md) | `@localess/nuxt` — module setup, token split, component auto-registration, server client |
| [docs/svelte.md](docs/svelte.md) | `@localess/svelte` — context init, components, action, stores, SSR |
| [docs/astro.md](docs/astro.md) | `@localess/astro` — integration, components, live preview |
| [docs/cli.md](docs/cli.md) | `@localess/cli` — contributor notes; the user-facing reference is `packages/cli/docs/` |
| [docs/decisions/](docs/decisions/) | ADRs — the WHY behind hard constraints |

Each package also ships agent docs for downstream AI agents: `packages/<name>/AGENTS.md` with `packages/<name>/docs/` in `@localess/react`, `@localess/cli` and `@localess/schema`, and a `SKILL.md` (`packages/<name>/SKILL.md`) in packages that have not moved to that layout yet (ADR 014), and a `CONTRIBUTING.md` with extension patterns. Contributor rules live in `CLAUDE.md`.

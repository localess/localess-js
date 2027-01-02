# F28 — Live edits carry resolved links, references and assets

**Status:** Done, released in 5.0.0 · **Spans:** SDK (this repo) + platform (`localess`, same F-number) · **Recorded:** 2026-10-04, from the
platform ↔ SDK sync audit; replanned 2026-12-22.

## Problem

A document fetched with `resolveLink` / `resolveReference` / `resolveAsset` carries three maps beside `data`: `links`, `references` and
`assets`, by id. Visual Editor edits sent only `data`, so every `LocalessDocument` rendered the new data with the maps from page load:

| Editor action                 | Preview result                                                           |
| ----------------------------- | ------------------------------------------------------------------------ |
| link text to another document | `findLink` → `/not-found`                                                |
| pick a reference              | `references[uri]` is `undefined` — empty render, or a throw if unguarded |
| pick a new image              | image shows, but no `alt` / dimensions                                   |

## Decisions

- **The editor sends the three maps with each `input` / `change`**, for the ids in `data`, read from an endpoint of the editor that shares
  its code with the CDN API's draft reads. They are left out when that read fails.
- **A map is applied only when the page asked for it**, so the preview does not hide a forgotten `resolveLink`. Localess answers a map asked
  for as `{}` when it is empty, which is how the SDK tells the two apart.
- **The rule lives once**, in `applyLiveEdit` of `@localess/live-preview`.

## Steps

| #   | Step                                                                                                         | State |
| --- | ------------------------------------------------------------------------------------------------------------ | ----- |
| 1   | Platform: the endpoint, the maps in the events, `{}` for an empty map                                        | Done  |
| 2   | `@localess/live-preview`: `LiveEdit`, `applyLiveEdit`; the e2e mock answers `{}`                             | Done  |
| 3   | React: `LocalessDocument` of the browser entry and of `/rsc` (the Server Action and its cache take the maps) | Done  |
| 4   | Vue, Svelte, Angular; Nuxt through Vue                                                                       | Done  |
| 5   | Astro: `livePreview` posts the maps, `getLivePayload` returns them, the pages use them                       | Done  |

Each step has browser tests on its playgrounds: a new link, reference and image sent through the mock's editor show without a save.

## Out of scope

- References inside references (the API resolves one level only).
- Refetching on `save` in the browser packages: not needed once the edits carry the maps.

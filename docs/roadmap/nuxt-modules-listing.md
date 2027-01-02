# List `@localess/nuxt` on nuxt.com/modules

**Status:** Backlog (not started) · **Spans:** SDK (this repo) only, so it has no platform F-number **Recorded:** 2026-12-21, from the
review of the package keywords.

## Problem

`@localess/nuxt` is not in the Nuxt module list at [nuxt.com/modules](https://nuxt.com/modules), where Nuxt users look for a module first.

Keywords don't get it there. The `nuxt-module` keyword, added on 2026-12-21, helps npm search only. A module is listed only when a pull
request to [nuxt/modules](https://github.com/nuxt/modules) adds it, following that repository's contribution guide
([Nuxt docs: List your module](https://nuxt.com/docs/4.x/guide/modules/ecosystem)). This differs from Astro, whose integrations directory
picks `@localess/astro` up from its `withastro` keyword.

## Proposal

`@localess/nuxt` 5 is on npm since 2026-12-27, so this can start:

1. Read the contribution guide of `nuxt/modules` and check the module against it: the fields its module file asks for (name, description,
   repository, npm package, website, category, compatibility, maintainers, icon) and any best practices it lists. Its requirements have not
   been checked yet.
2. Fill those fields from `packages/nuxt/package.json` and the README. The npm description is already written for a listing: "Nuxt module
   for the Localess headless CMS: …".
3. Open the pull request. The Nuxt team may ask for changes before it is listed.

Once listed, a release needs no further pull request unless the module's listed details change.

Not proposed: moving the module into the `nuxt-modules` GitHub organization, which Nuxt also offers. It would take the module out of this
monorepo, which keeps every package on one version.

# Keep Localess type names apart from schema type names

**Status:** Done on 2026-12-22 · **Spans:** SDK (this repo) + platform (`localess`) · **Recorded:** 2026-12-20

A schema's type name (its id in PascalCase: `hero-banner` takes `HeroBanner`) shares a scope with the types Localess declares in two places:
the file `type generate` writes, and the components of the OpenAPI spec Localess serves. A list of reserved names kept them apart. It didn't
scale: each new type had to be reserved, which broke the spaces that already used the name.

## What was decided

- **Every type Localess declares in those two places starts with `Localess`** (`LocalessContentAsset`, `LocalessContentData`,
  `LocalessLinks`, …), and no schema's type name may (`RESERVED_SCHEMA_PREFIX` in `@localess/schema` and in the platform's
  `@localess/shared`). A new type needs no new reserved name. The other option, a namespace (`localess.ContentAsset`), needed no reserved
  names at all, but gives awkward names in clients generated from the spec.
- **The prefix is compared as written, on the type name:** `localess-hero` is refused; `locales-switcher` takes `LocalesSwitcher` and is
  not.
- **`type generate --prefix` is removed.** It existed to avoid the clash.
- **The types of `@localess/model` keep their names.** They are in a module of their own, so they meet a schema's type only where a file
  imports both by name, which TypeScript reports there.
- **A stored schema that takes the name of a Localess type** (from before the rule) gets a number: `LocalessAssets2`.

## Related

- `packages/cli/src/commands/type/generate/generator.ts`, `packages/schema/src/validate.ts`
- Platform: `apps/server/src/modules/schemas/utils/open-api.ts`, `packages/shared/src/models/schema.model.ts`

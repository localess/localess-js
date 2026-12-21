/**
 * The name Localess gives a schema's types and components, from the schema's id: `-`, `_`, `.` and spaces separate
 * words, and each word starts upper case, as the name does. `hero-banner`, `hero_banner`, `heroBanner` and `HeroBanner`
 * all give `HeroBanner`. Localess refuses two schema ids with one name, so the name identifies a schema in its space.
 *
 * The framework packages match a component file to a schema through it: `hero-banner.tsx` and `HeroBanner.tsx` both
 * serve the schema `hero-banner`, as they serve `HeroBanner`.
 *
 * @param id - A schema id, or a file name without its extension.
 * @returns The name; the input unchanged when it has no separator and starts upper case.
 */
export function schemaTypeName(id: string): string {
  return id.replace(/[-_.\s]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/^[a-z]/, c => c.toUpperCase());
}

/**
 * A schema id's name in generated code, as Localess names its types: `-`, `_`, `.` and spaces
 * separate words, and every word starts upper case, as the name does. `hero-banner`, `hero_banner`,
 * `heroBanner` and `HeroBanner` all take `HeroBanner`.
 */
export function toPascalCase(str: string): string {
  return str.replace(/[-_.\s]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/^[a-z]/, c => c.toUpperCase());
}

/**
 * Each schema id's name ({@link toPascalCase}), unique. Localess refuses ids that take one name,
 * but a space imported from Localess 4.x may hold them (`button` and `Button`): the later ids, in id
 * order, and any whose name is in `taken`, get the first free `2`, `3`, ….
 */
export function typeNamesOf(ids: Iterable<string>, taken: Iterable<string> = []): Map<string, string> {
  const used = new Set(taken);
  const names = new Map<string, string>();
  for (const id of [...new Set(ids)].sort()) {
    const base = toPascalCase(id);
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}${n}`;
    used.add(name);
    names.set(id, name);
  }
  return names;
}

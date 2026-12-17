/** Prefix of a management token: the only token type the Management API, and so the CLI, accepts. */
export const MANAGEMENT_TOKEN_PREFIX = 'mgt_';

/** A count with its noun: `1 schema`, `2 schemas`. */
export function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** Whether a value is an object with keys (not an array, a string, a number or null). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function sortObjectKeys<T extends Record<string, unknown>>(input: T): T {
  return Object.keys(input)
    .sort()
    .reduce(
      (acc, key) => {
        const value = input[key];
        acc[key] =
          value !== null && typeof value === 'object' && !Array.isArray(value) ? sortObjectKeys(value as Record<string, unknown>) : value;
        return acc;
      },
      {} as Record<string, unknown>
    ) as T;
}

export function nestedObjectToFlat(input: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, nestedObjectToFlat(value as Record<string, unknown>, fullKey));
    } else {
      result[fullKey] = String(value);
    }
  }
  return result;
}

export function dotToNestedObject(input: Record<string, string>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    const parts = key.split('.');
    let current = result;
    for (let i = 0; i < parts.length; i++) {
      if (i === parts.length - 1) {
        current[parts[i]] = value;
      } else {
        if (!(parts[i] in current)) {
          current[parts[i]] = {};
        }
        current = current[parts[i]] as Record<string, unknown>;
      }
    }
  }
  return result;
}

/**
 * Nests dotted translation keys. A key that is also the parent of other keys (`button` beside
 * `button.save`) can't be both a value and an object, so the child keys are kept and the parent's
 * own value is dropped; `dropped` lists those keys so the caller can warn.
 */
export function toNestedTranslations(input: Record<string, string>): { nested: Record<string, unknown>; dropped: string[] } {
  const keys = Object.keys(input);
  const dropped = keys.filter(key => keys.some(other => other.startsWith(`${key}.`))).sort();
  const kept: Record<string, string> = {};
  for (const key of keys) {
    if (!dropped.includes(key)) kept[key] = input[key];
  }
  return { nested: dotToNestedObject(kept), dropped };
}

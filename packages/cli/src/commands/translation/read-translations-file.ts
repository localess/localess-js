import { describeError } from '../../errors';
import { readFile } from '../../file';
import { isPlainObject } from '../../utils';

/** Reads a translations file: a JSON object. The error for anything else names the file. */
export async function readTranslationsFile(path: string): Promise<Record<string, unknown>> {
  const content = await readFile(path);
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error(`${path} is not valid JSON: ${describeError(error)}`, { cause: error });
  }
  // An array's "keys" are 0, 1, …: a push of delete-missing-key would plan the deletion of every key in the space.
  if (!isPlainObject(parsed)) throw new Error(`${path} must be a JSON object of key → value`);
  return parsed;
}

/**
 * A nested file as dotted keys, leaves kept as they are (not turned into text), so the caller's string check can name
 * a number, `null` or a list. An empty object leaves no key. Shared by `diff` and `push`, so both read a file alike.
 */
export function flattenNested(input: Record<string, unknown>): Record<string, unknown> {
  // `Object.fromEntries` defines own properties, so a `__proto__` key stays a key (an assignment would set the prototype).
  return Object.fromEntries(leaves(input, ''));
}

function leaves(input: Record<string, unknown>, prefix: string): [string, unknown][] {
  return Object.entries(input).flatMap(([key, value]): [string, unknown][] => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    return isPlainObject(value) ? leaves(value, fullKey) : [[fullKey, value]];
  });
}

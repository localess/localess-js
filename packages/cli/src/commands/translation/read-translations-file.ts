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

/** Prefix of a Management token: the only token type the Management API, and so the CLI, accepts. */
export const MANAGEMENT_TOKEN_PREFIX = 'mgt_';

/** A count with its noun: `1 schema`, `2 schemas`. */
export function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

// Control characters, and those that turn the reading direction around.
const UNPRINTABLE = /[\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu;

/**
 * `text` from Localess (a document's name, an enum value) for the terminal, on one line: someone in the space wrote it,
 * and an escape sequence in it could hide or change what the CLI prints.
 */
export function printable(text: string): string {
  return text.replace(UNPRINTABLE, ' ');
}

const STRING_LITERAL_ESCAPES: Record<string, string> = {
  '\\': '\\\\',
  "'": "\\'",
  '\n': '\\n',
  '\r': '\\r',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * A single-quoted TypeScript string literal reading back as `value`, on one line: for text from Localess (a
 * description, an enum value) written into generated code.
 */
export function toStringLiteral(value: string): string {
  return `'${value.replace(/[\\'\n\r\u2028\u2029]/g, char => STRING_LITERAL_ESCAPES[char])}'`;
}

/**
 * The lines of a JSDoc comment holding `text`: one per line of the text, with `*` + `/` written as `*\/` so the
 * text can't close the comment early.
 */
export function toJsDocLines(text: string): string[] {
  return text.replace(/\*\//g, '*\\/').split(/\r\n|[\n\r\u2028\u2029]/);
}

/** Whether a value is an object with keys (not an array, a string, a number or null). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Translation keys are user data: on an object with no prototype, `toString`, `constructor` or `__proto__` is an
// ordinary own key, never the inherited member (or a way to reach Object.prototype).
function emptyRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

export function sortObjectKeys<T extends Record<string, unknown>>(input: T): T {
  return Object.keys(input)
    .sort()
    .reduce((acc, key) => {
      const value = input[key];
      acc[key] =
        value !== null && typeof value === 'object' && !Array.isArray(value) ? sortObjectKeys(value as Record<string, unknown>) : value;
      return acc;
    }, emptyRecord<unknown>()) as T;
}

export function dotToNestedObject(input: Record<string, string>): Record<string, unknown> {
  const result = emptyRecord<unknown>();
  for (const [key, value] of Object.entries(input)) {
    const parts = key.split('.');
    let current = result;
    for (let i = 0; i < parts.length; i++) {
      if (i === parts.length - 1) {
        current[parts[i]] = value;
      } else {
        if (!Object.hasOwn(current, parts[i])) {
          current[parts[i]] = emptyRecord<unknown>();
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
  const kept = emptyRecord<string>();
  for (const key of keys) {
    if (!dropped.includes(key)) kept[key] = input[key];
  }
  return { nested: dotToNestedObject(kept), dropped };
}

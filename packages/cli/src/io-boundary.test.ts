import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Guards the `--verbose` rule: every connection and file action has a log line. `http.ts` and `file.ts` write those
 * lines, so nothing else may reach the network or the disk.
 */
const RULES: { what: string; pattern: RegExp; allowed: string[] }[] = [
  { what: 'fetch()', pattern: /\bfetch\(/, allowed: ['http.ts'] },
  { what: 'the file system', pattern: /from ['"](node:)?fs(\/promises)?['"]/, allowed: ['file.ts'] },
  {
    what: 'jiti, which runs a file',
    pattern: /import\(['"]jiti['"]\)|from ['"]jiti['"]/,
    allowed: [join('commands', 'schema', 'loader.ts')],
  },
  {
    what: 'another way to the network or a process',
    pattern: /from ['"](node:)?(http|https|http2|net|tls|dgram|child_process)['"]|from ['"](axios|undici|got|node-fetch)['"]/,
    allowed: [],
  },
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return entry.endsWith('.ts') && !entry.endsWith('.test.ts') ? [full] : [];
  });
}

/** Code only: doc comments may name `fetch()`. */
const code = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

describe('io boundary', () => {
  it.each(RULES)('only the logging module uses $what', ({ pattern, allowed }) => {
    const users = sourceFiles(__dirname)
      .filter(file => pattern.test(code(file)))
      .map(file => relative(__dirname, file));
    expect(users.sort()).toEqual([...allowed].sort());
  });
});

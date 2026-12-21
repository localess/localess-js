import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;

const CLIENT_ONLY_REACT_APIS = [
  'Component',
  'createContext',
  'PureComponent',
  'useActionState',
  'useDeferredValue',
  'useEffect',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
];

function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith('.d.ts'))
    .map(file => join(SRC, file));
}

function clientOnlyImports(source: string): string[] {
  const names: string[] = [];
  for (const [, specifiers] of source.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s*from\s*['"]react['"]/g)) {
    for (const specifier of specifiers.split(',').map(it => it.trim())) {
      const name = specifier.split(/\s+as\s+/)[0];
      if (!specifier.startsWith('type ') && CLIENT_ONLY_REACT_APIS.includes(name)) names.push(name);
    }
  }
  return names;
}

describe("'use client' directives", () => {
  it('marks every module that imports a client-only React API', () => {
    const missing = sourceFiles()
      .map(file => ({ file, source: readFileSync(file, 'utf8') }))
      .filter(({ source }) => clientOnlyImports(source).length > 0 && !/^['"]use client['"];?/.test(source))
      .map(({ file, source }) => `${relative(SRC, file)} (${clientOnlyImports(source).join(', ')})`);

    expect(missing).toEqual([]);
  });

  it('finds the modules that use them', () => {
    const files = sourceFiles()
      .filter(file => clientOnlyImports(readFileSync(file, 'utf8')).length > 0)
      .map(file => relative(SRC, file))
      .sort();

    expect(files).toEqual(
      expect.arrayContaining(['core/components/localess-document.tsx', 'core/hooks/use-localess.ts', 'rsc/live-edit-listener.tsx'])
    );
  });
});

import type { SchemaExport } from '@localess/model';
import { describe, expect, it, vi } from 'vitest';

import type { SchemaPushResponse } from '../../models';
import { diffSchemas, printSchemaDiffMismatches, reconcileSchemaDiff, type SchemaDiffEntry, stableStringify } from './diff-schemas';

describe('stableStringify', () => {
  it('sorts keys recursively, preserves array order', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(stableStringify([{ b: 1, a: 2 }])).toBe('[{"a":2,"b":1}]');
  });

  it('handles primitives and null', () => {
    expect(stableStringify(null)).toBe('null');
    expect(stableStringify(5)).toBe('5');
  });
});

describe('diffSchemas', () => {
  const remote: SchemaExport[] = [
    { id: 'Same', type: 'node', fields: [{ name: 'label', kind: 'text' }] },
    { id: 'Changed', type: 'node', fields: [] },
    { id: 'Stale', type: 'enum', values: [] },
  ];
  const local: SchemaExport[] = [
    // identical to remote.Same but different key order — must be 'unchanged'
    { type: 'node', id: 'Same', fields: [{ kind: 'text', name: 'label' }] } as SchemaExport,
    { id: 'Changed', type: 'node', fields: [{ name: 'extra', kind: 'text' }] },
    { id: 'Fresh', type: 'root' },
  ];

  it('classifies create/update/unchanged/stale', () => {
    const result = Object.fromEntries(diffSchemas(local, remote).map(e => [e.id, e.status]));
    expect(result).toEqual({ Same: 'unchanged', Changed: 'update', Fresh: 'create', Stale: 'stale' });
  });

  it('orders entries: local order first, then stale', () => {
    expect(diffSchemas(local, remote).map(e => e.id)).toEqual(['Same', 'Changed', 'Fresh', 'Stale']);
  });

  it('reports everything unchanged when local and remote are identical', () => {
    expect(diffSchemas(remote, remote).map(e => e.status)).toEqual(['unchanged', 'unchanged', 'unchanged']);
  });

  it('reports empty diff for two empty arrays', () => {
    expect(diffSchemas([], [])).toEqual([]);
  });

  it('decides "changed" as Localess does: labels in any order, only the properties Localess stores', () => {
    const stored = [{ id: 'Card', type: 'node', labels: ['b', 'a'], fields: [{ name: 'label', kind: 'text' }] }] as SchemaExport[];
    const code = [
      { id: 'Card', type: 'node', labels: ['a', 'b'], fields: [{ name: 'label', kind: 'text' }], values: [] },
    ] as unknown as SchemaExport[];
    expect(diffSchemas(code, stored).map(e => e.status)).toEqual(['unchanged']);
  });

  it('still sees a change in labels, fields, enum values, the preview and the texts', () => {
    const base = {
      id: 'Card',
      type: 'node',
      displayName: 'Card',
      labels: ['a'],
      previewField: 'label',
      fields: [{ name: 'label', kind: 'text' }],
    };
    const changes = [
      { labels: ['a', 'b'] },
      { labels: undefined },
      { fields: [{ name: 'other', kind: 'text' }] },
      { previewField: undefined },
      { displayName: 'Tile' },
      { description: 'New' },
    ];
    for (const change of changes) {
      const code = [{ ...base, ...change }] as SchemaExport[];
      expect(
        diffSchemas(code, [base as SchemaExport]).map(e => e.status),
        JSON.stringify(change)
      ).toEqual(['update']);
    }
    const colors = { id: 'Colors', type: 'enum', values: [{ name: 'Red', value: 'red' }] } as SchemaExport;
    expect(diffSchemas([{ ...colors, values: [{ name: 'Blue', value: 'blue' }] } as SchemaExport], [colors]).map(e => e.status)).toEqual([
      'update',
    ]);
  });
});

describe('reconcileSchemaDiff', () => {
  const response = (ids: Partial<SchemaPushResponse['ids']> = {}): SchemaPushResponse => ({
    message: 'ok',
    counts: { created: 0, updated: 0, unchanged: 0 },
    ids: { created: [], updated: [], ...ids },
  });

  it('reports no mismatches when the server result matches the prediction', () => {
    const diff: SchemaDiffEntry[] = [
      { id: 'New', status: 'create' },
      { id: 'Changed', status: 'update' },
      { id: 'Same', status: 'unchanged' },
    ];
    expect(reconcileSchemaDiff(diff, response({ created: ['New'], updated: ['Changed'] }))).toEqual([]);
  });

  it('flags an id whose actual bucket differs from the prediction', () => {
    const diff: SchemaDiffEntry[] = [{ id: 'New', status: 'create' }];
    expect(reconcileSchemaDiff(diff, response())).toEqual([{ id: 'New', predicted: 'create', actual: 'unchanged' }]);
  });

  it('skips stale entries, since they are never sent to the server', () => {
    const diff: SchemaDiffEntry[] = [{ id: 'Old', status: 'stale' }];
    expect(reconcileSchemaDiff(diff, response())).toEqual([]);
  });
});

describe('printSchemaDiffMismatches', () => {
  it('prints nothing when there are no mismatches', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    printSchemaDiffMismatches([]);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('prints a warning line per mismatch', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    printSchemaDiffMismatches([{ id: 'New', predicted: 'create', actual: 'unchanged' }]);
    const logs = log.mock.calls.map(call => call.join(' '));
    expect(logs.some(line => line.includes('Prediction mismatch'))).toBe(true);
    expect(logs.some(line => line.includes('New: predicted "create", server reported "unchanged"'))).toBe(true);
    log.mockRestore();
  });
});

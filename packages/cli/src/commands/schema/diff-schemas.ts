import type { SchemaExport } from '@localess/model';

import { chalk } from '../../color';
import type { SchemaPushIds, SchemaPushResponse } from '../../models';

/** Section names of the schema report, the same words as `translation diff` uses ("code" for "file"). */
export const SCHEMA_DIFF_LABELS = { create: 'Only in code', update: 'Different', stale: 'Only in Localess' };

export type SchemaDiffStatus = 'create' | 'update' | 'unchanged' | 'stale';

export interface SchemaDiffEntry {
  id: string;
  status: SchemaDiffStatus;
}

/** Deterministic JSON with recursively sorted object keys (array order preserved), as the server's `stableStringify`. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value));
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      out[key] = sortKeysDeep(record[key]);
    }
    return out;
  }
  return value;
}

function isLabelsEqual(a?: string[], b?: string[]): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  return [...a].sort().join(',') === [...b].sort().join(',');
}

/**
 * Whether pushing `local` would change `remote`, decided as Localess's `isSchemaChanged` does: only the properties it
 * stores, labels in any order, absent and null alike, fields and enum values key-order-insensitive. So
 * `unchanged` here is a no-op there, and the push's prediction matches its answer.
 */
export function isSchemaChanged(remote: SchemaExport, local: SchemaExport): boolean {
  if (remote.type !== local.type) return true;
  if ((remote.displayName ?? undefined) !== (local.displayName ?? undefined)) return true;
  if ((remote.description ?? undefined) !== (local.description ?? undefined)) return true;
  if (!isLabelsEqual(remote.labels, local.labels)) return true;
  if (remote.type !== 'enum' && local.type !== 'enum') {
    if ((remote.previewField ?? undefined) !== (local.previewField ?? undefined)) return true;
    return stableStringify(remote.fields ?? []) !== stableStringify(local.fields ?? []);
  }
  if (remote.type === 'enum' && local.type === 'enum') {
    return stableStringify(remote.values ?? []) !== stableStringify(local.values ?? []);
  }
  return false;
}

/**
 * Classify each schema: create (local only), update (both, different), unchanged (both, equal),
 * stale (remote only). Local entries keep their order; stale entries follow.
 */
export function diffSchemas(local: SchemaExport[], remote: SchemaExport[]): SchemaDiffEntry[] {
  const remoteById = new Map(remote.map(schema => [schema.id, schema]));
  const localIds = new Set(local.map(schema => schema.id));
  const entries: SchemaDiffEntry[] = local.map(schema => {
    const other = remoteById.get(schema.id);
    if (!other) return { id: schema.id, status: 'create' };
    return { id: schema.id, status: isSchemaChanged(other, schema) ? 'update' : 'unchanged' };
  });
  for (const schema of remote) {
    if (!localIds.has(schema.id)) entries.push({ id: schema.id, status: 'stale' });
  }
  return entries;
}

export type SchemaActualStatus = 'created' | 'updated' | 'unchanged';

export interface SchemaDiffMismatch {
  id: string;
  predicted: SchemaDiffStatus;
  actual: SchemaActualStatus;
}

function actualStatus(id: string, ids: SchemaPushIds): SchemaActualStatus {
  if (ids.created.includes(id)) return 'created';
  if (ids.updated.includes(id)) return 'updated';
  return 'unchanged';
}

/**
 * Compares the pre-push diff against the server's push response, flagging any id whose
 * predicted status doesn't match what the server actually did (e.g. a concurrent change
 * between preview and push). `stale` entries are skipped: the push never sends them.
 */
export function reconcileSchemaDiff(diff: SchemaDiffEntry[], response: SchemaPushResponse): SchemaDiffMismatch[] {
  const mismatches: SchemaDiffMismatch[] = [];
  for (const entry of diff) {
    if (entry.status === 'stale') continue;
    const expected: SchemaActualStatus = entry.status === 'create' ? 'created' : entry.status === 'update' ? 'updated' : 'unchanged';
    const actual = actualStatus(entry.id, response.ids);
    if (actual !== expected) mismatches.push({ id: entry.id, predicted: entry.status, actual });
  }
  return mismatches;
}

/** Prints a warning block for each prediction mismatch; prints nothing when the list is empty. */
export function printSchemaDiffMismatches(mismatches: SchemaDiffMismatch[]): void {
  if (mismatches.length === 0) return;
  console.log(chalk.yellow.bold('\n⚠ Prediction mismatch (local preview vs server result):'));
  for (const { id, predicted, actual } of mismatches) {
    console.log(chalk.yellow(`  ${id}: predicted "${predicted}", server reported "${actual}"`));
  }
}

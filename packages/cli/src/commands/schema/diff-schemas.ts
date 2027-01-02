import type { SchemaEnumValue, SchemaExport, SchemaField } from '@localess/model';

import { chalk } from '../../color';
import type { DiffDetail } from '../../diff-report';
import type { SchemaPushIds, SchemaPushResponse } from '../../models';

/** Section names of the schema report, the same words as `translation diff` uses ("code" for "file"). */
export const SCHEMA_DIFF_LABELS = { create: 'Only in code', update: 'Different', stale: 'Only in Localess' };

export type SchemaDiffStatus = 'create' | 'update' | 'unchanged' | 'stale';

export interface SchemaDiffEntry {
  id: string;
  status: SchemaDiffStatus;
  /** What differs (`update` only). */
  changes?: SchemaChange[];
}

/** One difference of a schema in code (`local`) from the one in Localess (`remote`). */
export interface SchemaChange {
  symbol: '+' | '~' | '-';
  /** The field or enum value it is in; neither for the schema's own settings. */
  field?: string;
  value?: string;
  text: string;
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

function isLabelsEqual(first?: string[], second?: string[]): boolean {
  const [a, b] = [first ?? [], second ?? []];
  if (a.length !== b.length) return false;
  return [...a].sort().join(',') === [...b].sort().join(',');
}

/**
 * Whether pushing `local` would change `remote`, decided as Localess's `isSchemaChanged` does: only the properties it
 * stores, labels in any order, absent, null and empty alike, fields and enum values key-order-insensitive. So
 * `unchanged` here is a no-op there, and the push's prediction matches its answer.
 */
export function isSchemaChanged(remote: SchemaExport, local: SchemaExport): boolean {
  if (remote.type !== local.type) return true;
  if ((remote.displayName || undefined) !== (local.displayName || undefined)) return true;
  if ((remote.description || undefined) !== (local.description || undefined)) return true;
  if (!isLabelsEqual(remote.labels, local.labels)) return true;
  if (Boolean(remote.deprecated) !== Boolean(local.deprecated)) return true;
  if ((remote.deprecatedDescription || undefined) !== (local.deprecatedDescription || undefined)) return true;
  if (remote.type !== 'enum' && local.type !== 'enum') {
    if ((remote.previewField || undefined) !== (local.previewField || undefined)) return true;
    return stableStringify(remote.fields ?? []) !== stableStringify(local.fields ?? []);
  }
  if (remote.type === 'enum' && local.type === 'enum') {
    return stableStringify(remote.values ?? []) !== stableStringify(local.values ?? []);
  }
  return false;
}

const MAX_VALUE_LENGTH = 60;

/** A setting's value in one short line; absent, null and an empty list are `none`. */
function shown(value: unknown): string {
  if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) return 'none';
  const text = stableStringify(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…` : text;
}

const isNameList = (value: unknown): value is string[] => Array.isArray(value) && value.every(it => typeof it === 'string');

/** `key` from `remote` to `local`: for a list of names (`schemas`, `labels`), what comes and goes. */
function settingChange(key: string, remote: unknown, local: unknown): string | undefined {
  if (stableStringify(remote ?? null) === stableStringify(local ?? null)) return undefined;
  const [from, to] = [remote ?? [], local ?? []];
  if (isNameList(from) && isNameList(to)) {
    const moved = [...from.filter(it => !to.includes(it)).map(it => `-${it}`), ...to.filter(it => !from.includes(it)).map(it => `+${it}`)];
    return `${key} ${moved.length > 0 ? moved.join(' ') : 'in another order'}`;
  }
  return `${key} ${shown(remote)} → ${shown(local)}`;
}

/** The settings of `remote` and `local` that differ, `skipped` left out, in one line. */
function settingChanges(remote: object, local: object, skipped: string[]): string {
  const [from, to] = [remote as Record<string, unknown>, local as Record<string, unknown>];
  return [...new Set([...Object.keys(from), ...Object.keys(to)])]
    .filter(key => !skipped.includes(key))
    .flatMap(key => settingChange(key, from[key], to[key]) ?? [])
    .join(', ');
}

/** The fields, or an enum's values, that come, go, differ and move. */
function itemChanges<T extends object>(
  remote: readonly T[],
  local: readonly T[],
  item: { noun: 'field' | 'value'; key: keyof T & string; label: (it: T) => string }
): SchemaChange[] {
  const { noun, key, label } = item;
  const nameOf = (it: T) => String(it[key]);
  const [before, after] = [new Map(remote.map(it => [nameOf(it), it])), new Map(local.map(it => [nameOf(it), it]))];
  const at = (name: string) => (noun === 'field' ? { field: name } : { value: name });
  const changes = local.flatMap((it): SchemaChange[] => {
    const name = nameOf(it);
    const other = before.get(name);
    if (!other) return [{ symbol: '+', ...at(name), text: `${noun} ${label(it)}: only in your code` }];
    const settings = settingChanges(other, it, [key]);
    return settings ? [{ symbol: '~', ...at(name), text: `${noun} ${name}: ${settings}` }] : [];
  });
  for (const it of remote) {
    if (!after.has(nameOf(it))) {
      changes.push({ symbol: '-', ...at(nameOf(it)), text: `${noun} ${label(it)}: in Localess, not in your code; a push deletes it` });
    }
  }
  const kept = (list: readonly T[], other: Map<string, T>) =>
    list
      .map(nameOf)
      .filter(name => other.has(name))
      .join('\n');
  if (kept(remote, after) !== kept(local, before)) changes.push({ symbol: '~', text: `${noun}s in another order` });
  return changes;
}

/** What pushing `local` changes in `remote`: its settings, then its fields or values, as `isSchemaChanged` compares them. */
export function schemaChanges(remote: SchemaExport, local: SchemaExport): SchemaChange[] {
  const same = isLabelsEqual(remote.labels, local.labels) ? ['labels'] : [];
  // `deprecated: false` is stored as no `deprecated`.
  if (Boolean(remote.deprecated) === Boolean(local.deprecated)) same.push('deprecated');
  const settings = settingChanges(remote, local, ['id', 'fields', 'values', ...same]);
  const own: SchemaChange[] = settings ? [{ symbol: '~', text: settings }] : [];
  if (remote.type === 'enum' && local.type === 'enum') {
    const label = ({ name, value }: SchemaEnumValue) => (name === value ? value : `${value} ("${name}")`);
    return [...own, ...itemChanges(remote.values ?? [], local.values ?? [], { noun: 'value', key: 'value', label })];
  }
  if (remote.type === 'enum' || local.type === 'enum') return own;
  const label = ({ name, kind }: SchemaField) => `${name} (${kind})`;
  return [...own, ...itemChanges(remote.fields ?? [], local.fields ?? [], { noun: 'field', key: 'name', label })];
}

/** A change as a line of the report. */
export const describeSchemaChange = ({ symbol, text }: SchemaChange): DiffDetail => ({ symbol, text });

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
    if (!isSchemaChanged(other, schema)) return { id: schema.id, status: 'unchanged' };
    return { id: schema.id, status: 'update', changes: schemaChanges(other, schema) };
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

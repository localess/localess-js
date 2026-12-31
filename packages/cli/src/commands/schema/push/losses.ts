import type { SchemaDeprecatable, SchemaEnumValue, SchemaExport, SchemaField } from '@localess/model';

import { chalk } from '../../../color';
import type { SchemaLoss, SchemaLossDocuments, SchemaPushLosses } from '../../../models';
import { pluralize, printable } from '../../../utils';

/** Of a push to a Localess before 5.4.0. */
export const LOSSES_UNKNOWN = 'This Localess can not say whether the push takes content off your website: 5.4.0 and later can.';

const fieldsOf = (schema: SchemaExport | undefined): readonly SchemaField[] =>
  !schema || schema.type === 'enum' ? [] : (schema.fields ?? []);

const valuesOf = (schema: SchemaExport | undefined): readonly SchemaEnumValue[] => (schema?.type === 'enum' ? (schema.values ?? []) : []);

/** Each schema, field and enum value that `is` holds for, in the order of `schemas`: `Schema`, `Schema.field`, `Enum "value"`. */
function partsWhere(schemas: SchemaExport[], is: (it: SchemaDeprecatable) => boolean): string[] {
  return schemas.flatMap(schema => [
    ...(is(schema) ? [schema.id] : []),
    ...fieldsOf(schema)
      .filter(is)
      .map(field => `${schema.id}.${field.name}`),
    ...valuesOf(schema)
      .filter(is)
      .map(({ value }) => `${schema.id} "${value}"`),
  ]);
}

/** Everything that is deprecated. */
export const deprecatedParts = (schemas: SchemaExport[]): string[] => partsWhere(schemas, it => Boolean(it.deprecated));

/** Why `local` can't be pushed to a Localess that doesn't know `deprecated`, when it uses it. */
export function deprecatedNotKept(local: SchemaExport[]): string | undefined {
  const parts = deprecatedParts(local);
  if (parts.length === 0) return undefined;
  return `\`deprecated\` needs Localess 5.4.0 or later: this Localess would drop it from ${parts.join(', ')}.`;
}

/** Warns when a push takes `deprecated` off something that `remote`, the space, has it on: set in the app, most likely. */
export function warnUndeprecated(local: SchemaExport[], remote: SchemaExport[]): void {
  const kept = new Set(partsWhere(local, it => !it.deprecated));
  const undone = deprecatedParts(remote).filter(it => kept.has(it));
  if (undone.length === 0) return;
  console.warn(`The push takes \`deprecated\` off ${printable(undone.join(', '))}. Marked in the app? Then add it to your code first.`);
}

type LossEffect = 'goes' | 'returns' | 'stays';

/** What a loss does to the website: content goes, an old translation is back, or an old value stays that no longer fits. */
function effectOf({ reason }: SchemaLoss): LossEffect {
  if (reason === 'kind-mismatch') return 'stays';
  return reason === 'translations-restored' ? 'returns' : 'goes';
}

/** Why a push with these losses stops without a yes. */
export function notAccepted(found: SchemaPushLosses[]): string {
  const effects = new Set(found.flatMap(it => it.losses.map(effectOf)));
  const does = effects.has('goes')
    ? 'takes content off your website'
    : [
        ...(effects.has('returns') ? ['brings old translations back to your website'] : []),
        ...(effects.has('stays') ? ['leaves values that no longer fit their field'] : []),
      ].join(' and ');
  return `The push ${does}: run it in a terminal to confirm, or with --accept-data-loss.`;
}

function describeDocuments({ count, first }: SchemaLossDocuments): string {
  const paths = first.map(it => it.fullSlug);
  if (count > paths.length) paths.push(`and ${count - paths.length} more`);
  return `${pluralize(count, 'document')} (${paths.join(', ')})`;
}

function describeChange(schemaId: string, loss: SchemaLoss): string {
  if (loss.reason === 'value-removed') return `${schemaId} no longer has the value "${loss.value}"`;
  const field = `${schemaId}.${loss.field}`;
  switch (loss.reason) {
    case 'field-removed':
      return `${field} is deleted or renamed`;
    case 'kind-changed':
      return `${field} changes its kind, which can not take the content`;
    case 'kind-mismatch':
      return `${field} changes its kind`;
    case 'untranslated':
      return `${field} is no longer translatable, its translations go (from a draft too, at its next save)`;
    case 'translations-restored':
      return `${field} is translatable again`;
    case 'source-changed':
      return `${field} takes its options from another enum, without the chosen ones`;
    case 'schema-unlisted':
      return `${field} no longer allows ${loss.schema}`;
  }
  // A Localess newer than this CLI.
  return `${field}: ${(loss as { reason: string }).reason}`;
}

/** What a push does to the content in one field, or of one enum value, of a schema: `schema diff` puts it beside the change. */
export function lossWarning(found: SchemaPushLosses[], schemaId: string, item: { field?: string; value?: string }): string | undefined {
  const losses = (found.find(it => it.id === schemaId)?.losses ?? []).filter(it =>
    it.reason === 'value-removed' ? it.value === item.value : it.field === item.field
  );
  if (losses.length === 0) return undefined;
  const effects = losses.map(effectOf);
  if (effects.includes('goes')) return 'takes content off your website';
  return effects.includes('returns') ? 'brings old translations back' : 'values no longer fit';
}

/**
 * Warns which documents a push takes content of, and apart from them where an old translation comes back, or a value stays
 * but no longer fits its field.
 * Points at `deprecated` when a field, an enum value or a block goes that `remote`, the space's schemas, does not have as
 * deprecated yet.
 */
export function printPushLosses(found: SchemaPushLosses[], remote: SchemaExport[]): void {
  const all = found.flatMap(({ id, losses }) => losses.map(loss => ({ id, loss })));
  const print = (title: string, items: typeof all) => {
    if (items.length === 0) return;
    console.warn(chalk.yellow.bold(`\n⚠ ${title}`));
    for (const { id, loss } of items)
      console.warn(chalk.yellow(printable(`  ${describeChange(id, loss)}: ${describeDocuments(loss.documents)}`)));
  };
  print(
    'Content will disappear from your website, at the next publish of each document:',
    all.filter(it => effectOf(it.loss) === 'goes')
  );
  print(
    'Old translations will come back to your website, instead of what it shows now:',
    all.filter(it => effectOf(it.loss) === 'returns')
  );
  print(
    'Values stay on your website, but no longer fit their field:',
    all.filter(it => effectOf(it.loss) === 'stays')
  );
  const going = new Set(
    all.flatMap(({ id, loss }) => {
      const schema = remote.find(it => it.id === id);
      if (loss.reason === 'field-removed') return fieldsOf(schema).some(it => it.name === loss.field && it.deprecated) ? [] : ['field'];
      if (loss.reason === 'value-removed') return valuesOf(schema).some(it => it.value === loss.value && it.deprecated) ? [] : ['value'];
      if (loss.reason === 'schema-unlisted') return remote.some(it => it.id === loss.schema && it.deprecated) ? [] : ['block'];
      return [];
    })
  );
  if (going.size > 0) {
    const what = [...going]
      .sort()
      .join(', ')
      .replace(/, (?=\w+$)/, ' or ');
    console.warn(`Still moving the content? Keep the ${what} in code with \`deprecated: true\` until no document uses it.`);
  }
}

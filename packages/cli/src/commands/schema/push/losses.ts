import type { SchemaDeprecatable, SchemaEnumValue, SchemaExport, SchemaField } from '@localess/model';

import { chalk } from '../../../color';
import type { SchemaLoss, SchemaLossDocuments, SchemaPushLosses } from '../../../models';
import { pluralize } from '../../../utils';

const fieldsOf = (schema: SchemaExport | undefined): readonly SchemaField[] =>
  !schema || schema.type === 'enum' ? [] : (schema.fields ?? []);

const valuesOf = (schema: SchemaExport | undefined): readonly SchemaEnumValue[] => (schema?.type === 'enum' ? (schema.values ?? []) : []);

/** Everything that says it is deprecated, in the code's order: `Schema`, `Schema.field`, `Enum "value"`. */
export function deprecatedParts(schemas: SchemaExport[]): string[] {
  const says = (it: SchemaDeprecatable) => Boolean(it.deprecated || it.deprecatedDescription);
  return schemas.flatMap(schema => [
    ...(says(schema) ? [schema.id] : []),
    ...fieldsOf(schema)
      .filter(says)
      .map(field => `${schema.id}.${field.name}`),
    ...valuesOf(schema)
      .filter(says)
      .map(({ value }) => `${schema.id} "${value}"`),
  ]);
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
      return `${field} is no longer translatable, its translations go`;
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
  return losses.every(it => it.reason === 'kind-mismatch') ? 'values no longer fit' : 'takes content off your website';
}

/**
 * Warns which documents a push takes content of, and apart from them where a value stays but no longer fits its field.
 * Points at `deprecated` when a field, an enum value or a block goes that `remote`, the space's schemas, does not have as
 * deprecated yet.
 */
export function printPushLosses(found: SchemaPushLosses[], remote: SchemaExport[]): void {
  const all = found.flatMap(({ id, losses }) => losses.map(loss => ({ id, loss })));
  const print = (title: string, items: typeof all) => {
    if (items.length === 0) return;
    console.warn(chalk.yellow.bold(`\n⚠ ${title}`));
    for (const { id, loss } of items) console.warn(chalk.yellow(`  ${describeChange(id, loss)}: ${describeDocuments(loss.documents)}`));
  };
  print(
    'Content will disappear from your website, at the next publish of each document:',
    all.filter(it => it.loss.reason !== 'kind-mismatch')
  );
  print(
    'Values stay on your website, but no longer fit their field:',
    all.filter(it => it.loss.reason === 'kind-mismatch')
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

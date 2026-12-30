import type { SchemaExport, SchemaField } from '@localess/model';

import { chalk } from '../../../color';
import type { SchemaLoss, SchemaLossDocuments, SchemaPushLosses } from '../../../models';
import { pluralize } from '../../../utils';

const fieldsOf = (schema: SchemaExport | undefined): readonly SchemaField[] =>
  !schema || schema.type === 'enum' ? [] : (schema.fields ?? []);

/** `Schema.field` of every field that says it is deprecated, in the code's order. */
export function deprecatedFields(schemas: SchemaExport[]): string[] {
  return schemas.flatMap(schema =>
    fieldsOf(schema)
      .filter(field => field.deprecated || field.deprecatedDescription)
      .map(field => `${schema.id}.${field.name}`)
  );
}

function describeDocuments({ count, first }: SchemaLossDocuments): string {
  const paths = first.map(it => it.fullSlug);
  if (count > paths.length) paths.push(`and ${count - paths.length} more`);
  return `${pluralize(count, 'document')} (${paths.join(', ')})`;
}

function describeLoss(schemaId: string, loss: SchemaLoss): string {
  const field = `${schemaId}.${loss.field}`;
  const change = {
    'field-removed': `${field} is deleted or renamed`,
    'kind-changed': `${field} changes its kind`,
    'schema-unlisted': `${field} no longer allows ${loss.schema}`,
  }[loss.reason];
  return `${change}: ${describeDocuments(loss.documents)}`;
}

/**
 * Warns which documents a push takes content of. Points at `deprecated` when a field goes that `remote`, the space's
 * schemas, does not have as deprecated yet.
 */
export function printPushLosses(found: SchemaPushLosses[], remote: SchemaExport[]): void {
  console.warn(chalk.yellow.bold('\n⚠ Content will disappear from your website, at the next publish of each document:'));
  for (const { id, losses } of found) for (const loss of losses) console.warn(chalk.yellow(`  ${describeLoss(id, loss)}`));
  const isDeprecated = (id: string, name: string) =>
    fieldsOf(remote.find(it => it.id === id)).some(field => field.name === name && field.deprecated);
  if (found.some(({ id, losses }) => losses.some(it => it.reason === 'field-removed' && !isDeprecated(id, it.field)))) {
    console.warn('Still moving the content? Keep the field in code with `deprecated: true` until no document uses it.');
  }
}

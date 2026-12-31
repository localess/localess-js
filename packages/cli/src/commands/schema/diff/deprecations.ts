import type { SchemaExport } from '@localess/model';

import { chalk } from '../../../color';
import type { SchemaDeprecation } from '../../../models';
import { pluralize, printable } from '../../../utils';
import { deprecatedParts } from '../push/losses';

const UNUSED = 'not used any more, can be deleted';

const documentsLeft = (count: number) => (count > 0 ? `${pluralize(count, 'document')} left` : UNUSED);

function usageLeft({ documents, fields }: { documents: number; fields: number }): string {
  const left: string[] = [];
  if (documents > 0) left.push(`${pluralize(documents, 'document')} left`);
  if (fields > 0) left.push(`used by ${pluralize(fields, 'field')}`);
  return left.join(', ') || UNUSED;
}

/** Whether anything in the space's schemas is deprecated: without it there is nothing to ask Localess for. */
export const hasDeprecations = (remote: SchemaExport[]): boolean => deprecatedParts(remote).length > 0;

/** Prints what is deprecated in Localess, and what still uses each. */
export function printDeprecations(found: SchemaDeprecation[]): void {
  const lines = found.flatMap(({ schema, usage, fields, values }) => [
    ...(usage ? [`${schema}: ${usageLeft(usage)}`] : []),
    ...fields.map(it => `${schema}.${it.name}: ${documentsLeft(it.documents)}`),
    ...values.map(it => `${schema} "${it.value}": ${documentsLeft(it.documents)}`),
  ]);
  if (lines.length === 0) return;
  console.log(chalk.bold('\nDeprecated in Localess'));
  for (const line of lines) console.log(`  ${printable(line)}`);
}

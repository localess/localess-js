import process from 'node:process';

import type { SchemaExport } from '@localess/model';

import { ask } from '../../../ask';
import { chalk } from '../../../color';
import type { SchemaLeftOut, SchemaPushResponse } from '../../../models';
import { pluralize, printable } from '../../../utils';
import { describeDocuments } from './losses';

/** The option of `schema push`, as the messages name it. */
export const DELETE_OPTION = '--delete-schemas-not-in-code';

/** Of a push with the option to a Localess before 5.4.0. */
export const DELETE_UNKNOWN = `${DELETE_OPTION} needs Localess 5.4.0 or later: this Localess can not say what still uses a schema.`;

/** A schema that is in the space and not in the code. */
export interface NotInCode {
  id: string;
  deprecated: boolean;
  /** Whether a document, or a field of a schema that stays, needs it. */
  used: boolean;
  /** `used` in words, or that it is not. */
  usage: string;
  /** Of an unused one: the others here that name it, unused too. It can only be deleted together with them. */
  onlyWith: string[];
}

const MAX_FIELDS = 5;

function describeUsage({ usage: { contents, blocks, fields }, onlyWith }: SchemaLeftOut, deprecated: boolean): string {
  const parts: string[] = [];
  for (const documents of [contents, blocks]) if (documents.count > 0) parts.push(describeDocuments(documents, deprecated ? 'left' : ''));
  if (fields.length > 0) {
    const names = fields.slice(0, MAX_FIELDS).map(it => `${it.schema}.${it.field}`);
    if (fields.length > names.length) names.push(`and ${fields.length - names.length} more`);
    parts.push(`used by ${names.join(', ')}`);
  }
  if (parts.length > 0) return parts.join(', ');
  if (onlyWith.length > 0) return `used only by ${onlyWith.join(', ')}`;
  return deprecated ? 'not used any more' : 'not used';
}

/** What Localess answered (`getLeftOut`) about the schemas that `remote`, the space's, has beyond the code. */
export function notInCode(found: SchemaLeftOut[], remote: SchemaExport[]): NotInCode[] {
  const deprecated = new Set(remote.filter(it => it.deprecated).map(it => it.id));
  return found.map(it => ({
    id: it.id,
    deprecated: deprecated.has(it.id),
    used: it.usage.contents.count + it.usage.blocks.count + it.usage.fields.length > 0,
    usage: describeUsage(it, deprecated.has(it.id)),
    onlyWith: it.onlyWith,
  }));
}

function lines(schemas: NotInCode[], after: (it: NotInCode) => string = () => ''): string[] {
  const width = Math.max(...schemas.map(it => it.id.length));
  return schemas.map(it => printable(`  ${it.id.padEnd(width)}   ${it.deprecated ? 'deprecated, ' : ''}${it.usage}${after(it)}`));
}

/** Says which schemas a push keeps although they are not in the code, why, and what to do about each. */
export function printKept(schemas: NotInCode[]): void {
  if (schemas.length === 0) return;
  console.warn(chalk.yellow.bold('\n⚠ Not in your code, kept in Localess:'));
  for (const line of lines(schemas)) console.warn(chalk.yellow(line));
  if (schemas.some(it => it.used)) console.warn('Still used? Keep it in your code with `deprecated: true` until nothing uses it.');
  if (schemas.some(it => !it.used)) console.warn(`Delete the unused ones with \`schema push\` and ${DELETE_OPTION}.`);
}

/** Those of `schemas` that can be deleted together: one goes only when every other that names it goes, too. */
function together(schemas: NotInCode[]): NotInCode[] {
  const names = new Set(schemas.map(it => it.id));
  const going = schemas.filter(it => it.onlyWith.every(name => names.has(name)));
  return going.length < schemas.length ? together(going) : going;
}

/** The ones that a push with the option deletes without a question. */
export function deletedUnasked(schemas: NotInCode[]): NotInCode[] {
  return together(schemas.filter(it => !it.used && it.deprecated));
}

/** Says what a push with the option does with each schema that is not in the code. */
export function printDeletions(schemas: NotInCode[]): void {
  if (schemas.length === 0) return;
  console.warn(chalk.yellow.bold('\n⚠ Not in your code:'));
  const asks = process.stdin.isTTY;
  const unasked = deletedUnasked(schemas);
  const verdict = (it: NotInCode) => {
    if (it.used) return ': kept';
    if (!it.deprecated) return `, but not deprecated: ${asks ? 'asks first' : 'kept'}`;
    if (unasked.includes(it)) return ': will be deleted';
    return asks ? ': deleted only with it' : ': kept';
  };
  for (const line of lines(schemas, verdict)) console.warn(chalk.yellow(line));
  if (!asks && schemas.some(it => !it.used && !it.deprecated))
    console.warn('Without a terminal to ask in, only deprecated ones are deleted: mark the others in the app first.');
}

/**
 * The unused schemas to delete: the deprecated ones without a question, any other after a yes. Without a terminal it is
 * kept, whatever the options say: a colleague may have just made it in the app.
 */
export async function chooseDeletions(schemas: NotInCode[]): Promise<string[]> {
  const chosen: NotInCode[] = [];
  for (const it of schemas) {
    if (it.used) continue;
    if (it.deprecated || (await ask(`${printable(it.id)} is not deprecated. A colleague may have just made it in the app. Delete it?`)))
      chosen.push(it);
  }
  return together(chosen).map(it => it.id);
}

/**
 * After a push with the option that sent `sent` to be deleted: what it left in the space, and why. Localess `kept` what
 * something uses since it was checked; one it neither deleted nor kept was gone already.
 */
export function printStillThere(schemas: NotInCode[], sent: string[] = [], { kept = [] }: Pick<SchemaPushResponse, 'kept'> = {}): void {
  const inUse = schemas.filter(it => it.used || kept.some(({ id }) => id === it.id)).map(it => it.id);
  const parts = inUse.length > 0 ? [`${inUse.join(', ')} (in use)`] : [];
  for (const { id, onlyWith } of schemas) {
    if (inUse.includes(id) || sent.includes(id)) continue;
    const users = onlyWith.filter(it => !sent.includes(it));
    parts.push(`${id} (${users.length > 0 ? `used by ${users.join(', ')}` : 'not deprecated'})`);
  }
  if (parts.length > 0) console.log(printable(`Kept: ${parts.join(', ')}`));
}

/** Of a Localess before 5.4.0, which can't say what uses them. */
export function printKeptUnknown(count: number): void {
  console.warn(
    count === 1
      ? '1 schema only in Localess is kept. Delete it in the app if you no longer need it.'
      : `${pluralize(count, 'schema')} only in Localess are kept. Delete them in the app if you no longer need them.`
  );
}

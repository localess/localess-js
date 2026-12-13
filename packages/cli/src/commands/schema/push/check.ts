import type { SchemaExport, SchemaField } from '../../../models';
import { isSchemaChanged } from '../diff-schemas';

type SchemaKind = SchemaExport['type'];

/** The server's wording for a reference to a missing schema or one of another type. */
function referenceProblem(target: string, types: ReadonlyMap<string, SchemaKind>, wanted: 'NODE' | 'ENUM'): string {
  return types.has(target)
    ? `'${target}', which is not ${wanted === 'ENUM' ? 'an' : 'a'} ${wanted} schema`
    : `'${target}', which does not exist`;
}

/** Field kinds whose value can be a schema's preview (`previewField`), as the server's `SCHEMA_PREVIEW_FIELD_KINDS`. */
const PREVIEW_FIELD_KINDS: readonly SchemaField['kind'][] = [
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'COLOR',
  'DATE',
  'DATETIME',
  'BOOLEAN',
  'OPTION',
  'OPTIONS',
];

/** Why `previewField` can not be the preview: not a field of the schema, or of a kind that can not be one. */
function previewFieldProblem(previewField: string | undefined, fields: SchemaField[]): string | undefined {
  if (!previewField) return undefined;
  const field = fields.find(it => it.name === previewField);
  if (!field) return `preview field '${previewField}' is not a field of the schema`;
  if (!PREVIEW_FIELD_KINDS.includes(field.kind))
    return `preview field '${previewField}' is a ${field.kind} field, which can not be a preview`;
  return undefined;
}

/** Blocks (`schemas`) must be NODE schemas, options (`source`) an ENUM. */
function fieldProblems(field: SchemaField, types: ReadonlyMap<string, SchemaKind>): string[] {
  if (field.kind === 'SCHEMA' || field.kind === 'SCHEMAS') {
    return (field.schemas ?? [])
      .filter(it => types.get(it) !== 'NODE')
      .map(it => `field '${field.name}' allows ${referenceProblem(it, types, 'NODE')}`);
  }
  if ((field.kind === 'OPTION' || field.kind === 'OPTIONS') && types.get(field.source) !== 'ENUM') {
    return [`field '${field.name}' takes its options from ${referenceProblem(field.source, types, 'ENUM')}`];
  }
  return [];
}

/**
 * What the server would refuse in a push of `local` to a space holding `remote`, with the server's messages, in local
 * order: a schema whose type would change, then the rules across the fields of created or updated components (names
 * unique, a previewable `previewField`, references checked against the schemas as the push leaves them: a schema
 * keeps its type; new ones add theirs). Unchanged schemas and schemas
 * only in Localess are not checked, as the server doesn't.
 */
export function findPushProblems(local: SchemaExport[], remote: SchemaExport[]): string[] {
  const remoteById = new Map(remote.map(schema => [schema.id, schema]));
  const types = new Map<string, SchemaKind>(remote.map(schema => [schema.id, schema.type]));
  for (const schema of local) if (!types.has(schema.id)) types.set(schema.id, schema.type);

  const problems: string[] = [];
  const written: SchemaExport[] = [];
  for (const schema of local) {
    const other = remoteById.get(schema.id);
    if (other && other.type !== schema.type) {
      problems.push(
        `Schema '${schema.id}': its type is ${other.type} and can't change to ${schema.type}. Use a new name, or delete the schema in the app first.`
      );
    } else if (!other || isSchemaChanged(other, schema)) {
      written.push(schema);
    }
  }
  for (const schema of written) {
    if (schema.type === 'ENUM') continue;
    // The server's `checkSchemaFields`, in its order: duplicate names, the preview, then each field's references.
    const fields = schema.fields ?? [];
    const names = fields.map(it => it.name);
    const own = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))].map(
      name => `field '${name}' is defined more than once`
    );
    const preview = previewFieldProblem(schema.previewField, fields);
    if (preview) own.push(preview);
    for (const field of fields) own.push(...fieldProblems(field, types));
    problems.push(...own.map(it => `Schema '${schema.id}': ${it}`));
  }
  return problems;
}

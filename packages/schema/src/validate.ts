import type { SchemaDeprecatable, SchemaFieldKind, TranslatableSchemaFieldKind } from '@localess/model';

import type { ComponentDefinition, LocalessSchemaConfig, SchemaDefinition } from './define.js';

const SCHEMA_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
const FIELD_NAME_PATTERN = /^[a-z][a-zA-Z0-9_]*[a-zA-Z0-9]$/;
const ENUM_VALUE_PATTERN = /^[a-zA-Z]$|^[a-zA-Z][a-zA-Z0-9-_]*[a-zA-Z0-9]$/;

/**
 * The start of every type name Localess gives its own types: the fixed components of the OpenAPI spec it serves
 * (`LocalessContent`) and the helper types `npx @localess/cli type generate` declares (`LocalessContentAsset`). `validate` refuses a
 * schema id whose type name starts with it (`schema/reserved-id`), as Localess does: `localess-hero`, but not
 * `locales-switcher` (`LocalesSwitcher`).
 */
export const RESERVED_SCHEMA_PREFIX = 'Localess';
const RESERVED_FIELD_NAMES = ['_id', '_schema'];

// The name Localess gives a schema's types and components: `-`, `_` and `.` separate words, and every word starts
// upper case, as the name does (`hero-banner` and `heroBanner` both take `HeroBanner`).
const typeNameOf = (id: string): string =>
  id.replace(/[-_.]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase()).replace(/^[a-z]/, c => c.toUpperCase());
// A Record, so adding or removing a translatable kind in @localess/model fails to compile here.
const TRANSLATABLE_FIELD_KINDS: Record<TranslatableSchemaFieldKind, true> = {
  text: true,
  textarea: true,
  richtext: true,
  markdown: true,
  number: true,
  color: true,
  date: true,
  datetime: true,
  boolean: true,
  option: true,
  options: true,
  link: true,
  asset: true,
  assets: true,
};
// The kinds Localess accepts as a schema's previewField. A Record, so a new kind in @localess/model fails to compile here.
const PREVIEW_FIELD_KINDS: Record<SchemaFieldKind, boolean> = {
  text: true,
  textarea: true,
  number: true,
  color: true,
  date: true,
  datetime: true,
  boolean: true,
  option: true,
  options: true,
  richtext: false,
  markdown: false,
  link: false,
  reference: false,
  references: false,
  asset: false,
  assets: false,
  schema: false,
  schemas: false,
};

type FieldDefinition = NonNullable<ComponentDefinition['fields']>[number];

/** What an `option`/`options` or `schema`/`schemas` field can be filled with; `undefined` for a schema the config lacks. */
function choicesOf(field: FieldDefinition, byId: Map<string, SchemaDefinition>): (SchemaDeprecatable | undefined)[] {
  if (field.kind === 'option' || field.kind === 'options') {
    const source = byId.get(field.source);
    return source?.type === 'enum' ? [...(source.values ?? [])] : [];
  }
  return field.kind === 'schema' || field.kind === 'schemas' ? (field.schemas ?? []).map(id => byId.get(id)) : [];
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
}

/**
 * Validate a schema config against the Localess authoring rules (ID/name patterns, reserved
 * names, length limits, reference resolution). Non-throwing; `ok` is false only when at least
 * one error-severity issue is present — warnings alone don't fail validation.
 */
const RANGES = [
  ['minLength', 'maxLength', true],
  ['minValue', 'maxValue', false],
  ['minValues', 'maxValues', true],
] as const;

function rangeProblems(field: object): string[] {
  const problems: string[] = [];
  const valueOf = (key: string): number | undefined => {
    const value = (field as Record<string, unknown>)[key];
    return typeof value === 'number' ? value : undefined;
  };
  for (const [minKey, maxKey, count] of RANGES) {
    const min = valueOf(minKey);
    const max = valueOf(maxKey);
    if (count) {
      if (min !== undefined && min < 0) problems.push(`Field ${minKey} (${min}) is negative`);
      if (max !== undefined && max < 0) problems.push(`Field ${maxKey} (${max}) is negative`);
      for (const [key, value] of [
        [minKey, min],
        [maxKey, max],
      ] as const) {
        if (value !== undefined && !Number.isInteger(value)) problems.push(`Field ${key} (${value}) is not a whole number`);
      }
    }
    if (min !== undefined && max !== undefined && min > max) {
      problems.push(`Field ${minKey} (${min}) is greater than ${maxKey} (${max}): no value can satisfy both`);
    }
  }
  return problems;
}

export function validate(config: LocalessSchemaConfig): ValidationResult {
  const issues: ValidationIssue[] = [];
  const error = (code: string, path: string, message: string) => issues.push({ severity: 'error', code, path, message });
  const warning = (code: string, path: string, message: string) => issues.push({ severity: 'warning', code, path, message });
  const deprecation = (it: SchemaDeprecatable, prefix: 'schema' | 'field' | 'enum', path: string) => {
    if (!it.deprecatedDescription) return;
    // Not sent, so of any length (`toSchemaExport`).
    if (!it.deprecated) warning(`${prefix}/not-deprecated`, path, 'deprecatedDescription is shown only with deprecated: true');
    else if (it.deprecatedDescription.length > 250) {
      error(`${prefix}/deprecated-description-too-long`, path, 'deprecatedDescription exceeds 250 characters');
    }
  };
  const byId = new Map<string, SchemaDefinition>();
  for (const schema of config.schemas) byId.set(schema.id, schema);
  const ids = config.schemas.map(it => it.id);
  for (const id of new Set(ids.filter((id, index) => ids.indexOf(id) !== index))) {
    error('schema/duplicate-id', id, `Schema id '${id}' is defined more than once`);
  }
  const firstByTypeName = new Map<string, string>();

  for (const schema of config.schemas) {
    const path = schema.id;
    if (schema.id.length < 2 || schema.id.length > 50 || !SCHEMA_ID_PATTERN.test(schema.id)) {
      error('schema/invalid-id', path, `Schema id '${schema.id}' must match ${SCHEMA_ID_PATTERN} and be 2-50 characters`);
    }
    const typeName = typeNameOf(schema.id);
    if (typeName.startsWith(RESERVED_SCHEMA_PREFIX)) {
      error(
        'schema/reserved-id',
        path,
        `Schema id '${schema.id}' is reserved: its type name ${typeName} starts with ${RESERVED_SCHEMA_PREFIX}`
      );
    }
    const other = firstByTypeName.get(typeName.toLowerCase());
    if (other !== undefined && other !== schema.id) {
      const otherTypeName = typeNameOf(other);
      const clash = otherTypeName === typeName ? `as '${other}' does` : `which differs only in case from ${otherTypeName} of '${other}'`;
      error('schema/type-name-clash', path, `Schema id '${schema.id}' takes the type name ${typeName}, ${clash}`);
    } else if (other === undefined) firstByTypeName.set(typeName.toLowerCase(), schema.id);
    if (schema.displayName && schema.displayName.length > 50) {
      error('schema/display-name-too-long', path, 'displayName exceeds 50 characters');
    }
    if (schema.displayName && schema.displayName.trim() !== schema.displayName) {
      error('schema/display-name-spaces', path, `displayName '${schema.displayName}' has spaces around it`);
    }
    if (schema.description && schema.description.length > 250) {
      error('schema/description-too-long', path, 'description exceeds 250 characters');
    }
    deprecation(schema, 'schema', path);
    for (const label of schema.labels ?? []) {
      if (label.length < 2 || label.length > 50 || /\s/.test(label)) {
        error('schema/invalid-label', path, `Label '${label}' must be 2-50 characters without spaces`);
      }
    }

    if (schema.type === 'enum') {
      const values = schema.values ?? [];
      if (values.length === 0) {
        warning(
          'enum/no-values',
          path,
          `enum '${schema.id}' has no values: its option fields offer nothing, and a required one can never be filled`
        );
      }
      values.forEach((value, index) => {
        if (value.name.length < 1 || value.name.length > 50 || value.name.trim() !== value.name) {
          error('enum/invalid-value-name', `${path}.${value.name}`, 'Enum value name must be 1-50 characters without spaces around');
        }
        if (value.value.length < 1 || value.value.length > 50 || !ENUM_VALUE_PATTERN.test(value.value)) {
          error('enum/invalid-value', `${path}.${value.name}`, `Enum value '${value.value}' is invalid`);
        }
        deprecation(value, 'enum', `${path}.${value.name}`);
        if (values.findIndex(it => it.value === value.value) !== index) {
          error(
            'enum/duplicate-value',
            `${path}.${value.name}`,
            `Enum value '${value.value}' is used twice: content could not tell the two apart`
          );
        }
        if (values.findIndex(it => it.name === value.name) !== index) {
          warning(
            'enum/duplicate-name',
            `${path}.${value.name}`,
            `Enum value name '${value.name}' is used twice: editors could not tell the two apart`
          );
        }
      });
      continue;
    }

    // `root` | `node`
    const names = (schema.fields ?? []).map(it => it.name);
    for (const name of new Set(names.filter((name, index) => names.indexOf(name) !== index))) {
      error('field/duplicate-name', `${path}.${name}`, `Field name '${name}' is defined more than once`);
    }
    const fieldNames = new Set(names);
    const previewField = schema.previewField ? (schema.fields ?? []).find(it => it.name === schema.previewField) : undefined;
    if (schema.previewField && !fieldNames.has(schema.previewField)) {
      error('schema/unknown-preview-field', path, `previewField '${schema.previewField}' does not exist on '${schema.id}'`);
    } else if (previewField && !PREVIEW_FIELD_KINDS[previewField.kind]) {
      error(
        'schema/preview-field-kind',
        path,
        `previewField '${previewField.name}' is a ${previewField.kind} field, which can not be a preview`
      );
    }
    for (const field of schema.fields ?? []) {
      const fieldPath = `${path}.${field.name}`;
      if (field.name.length < 2 || field.name.length > 50 || !FIELD_NAME_PATTERN.test(field.name) || field.name.includes('_i18n_')) {
        error('field/invalid-name', fieldPath, `Field name '${field.name}' must be camelCase, 2-50 characters, without '_i18n_'`);
      }
      if (RESERVED_FIELD_NAMES.some(it => it.toLowerCase() === field.name.toLowerCase())) {
        error('field/reserved-name', fieldPath, `Field name '${field.name}' is reserved`);
      }
      if (field.displayName && field.displayName.length > 50) {
        error('field/display-name-too-long', fieldPath, 'Field displayName exceeds 50 characters');
      }
      if (field.displayName && field.displayName.trim() !== field.displayName) {
        error('field/display-name-spaces', fieldPath, `Field displayName '${field.displayName}' has spaces around it`);
      }
      if (field.description && field.description.length > 250) {
        error('field/description-too-long', fieldPath, 'Field description exceeds 250 characters');
      }
      deprecation(field, 'field', fieldPath);
      const choices = field.deprecated ? [] : choicesOf(field, byId);
      if (choices.length > 0 && choices.every(it => it?.deprecated)) {
        warning(
          'field/only-deprecated',
          fieldPath,
          `every ${'source' in field ? `value of '${field.source}'` : 'schema the field allows'} is deprecated: editors can't fill the field, so it is not required`
        );
      }
      for (const problem of rangeProblems(field)) error('field/invalid-range', fieldPath, problem);
      if ('translatable' in field && field.translatable && !(field.kind in TRANSLATABLE_FIELD_KINDS)) {
        error(
          'field/translatable-unsupported',
          fieldPath,
          `${field.kind} fields cannot be translatable; the Localess editor never translates them`
        );
      }
      if (field.kind === 'option' || field.kind === 'options') {
        const source = byId.get(field.source);
        if (!source) {
          error('field/unresolved-source', fieldPath, `source '${field.source}' does not resolve to a schema in the config`);
        } else if (source.type !== 'enum') {
          error('field/source-not-enum', fieldPath, `source '${field.source}' must be an enum schema`);
        } else if (field.kind === 'options' && typeof field.minValues === 'number') {
          const count = source.values?.length ?? 0;
          if (count > 0 && field.minValues > count) {
            warning(
              'field/min-values-unreachable',
              fieldPath,
              `minValues (${field.minValues}) is more than the ${count} value${count === 1 ? '' : 's'} of '${field.source}': no selection can reach it`
            );
          }
        }
      }
      if (field.kind === 'schema' || field.kind === 'schemas') {
        if (!field.schemas || field.schemas.length === 0) {
          error('field/missing-schemas', fieldPath, `${field.kind} field must list at least one node schema in 'schemas'`);
        }
        for (const ref of field.schemas ?? []) {
          const target = byId.get(ref);
          if (!target) {
            error('field/unresolved-schema-ref', fieldPath, `schemas ref '${ref}' does not resolve to a schema in the config`);
          } else if (target.type === 'enum') {
            error('field/schema-ref-is-enum', fieldPath, `schemas ref '${ref}' must be a node schema, not an enum`);
          } else if (target.type === 'root') {
            error(
              'field/schema-ref-is-root',
              fieldPath,
              `schemas ref '${ref}' must be a node schema; the editor never offers a root schema`
            );
          }
        }
      }
    }
  }

  const listed = new Set<string>();
  for (const schema of config.schemas) {
    if (schema.type === 'enum') continue;
    for (const field of schema.fields ?? []) {
      if (field.kind !== 'schema' && field.kind !== 'schemas') continue;
      for (const ref of field.schemas ?? []) if (ref !== schema.id) listed.add(ref);
    }
  }
  for (const schema of config.schemas) {
    if (schema.type === 'node' && !listed.has(schema.id)) {
      warning(
        'schema/unused-node',
        schema.id,
        `node '${schema.id}' is listed by no schema or schemas field of another schema in this config: editors can not add it`
      );
    }
  }

  return { ok: !issues.some(it => it.severity === 'error'), issues };
}

import type {
  SchemaComponentExport,
  SchemaDeprecatable,
  SchemaEnumExport,
  SchemaEnumValue,
  SchemaField,
  SchemaFieldKind,
} from '@localess/model';

type Prettify<T> = { [K in keyof T]: T[K] } & {};

/**
 * Deep-readonly view of a wire type. Definitions created with `const` type parameters carry
 * readonly arrays/tuples, which the mutable wire types would reject — every authoring-facing
 * type is therefore expressed through this.
 */
type DeepReadonly<T> = T extends readonly (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

/** Result of defineEnum — readonly view of the wire SchemaEnumExport. */
export type EnumDefinition = DeepReadonly<SchemaEnumExport>;
/** Result of defineSchema — readonly view of the wire SchemaComponentExport. */
export type ComponentDefinition = DeepReadonly<SchemaComponentExport>;
/** Any schema definition. */
export type SchemaDefinition = ComponentDefinition | EnumDefinition;

/** A registry of schema definitions — the unit the CLI loads and inference resolves against. */
export interface LocalessSchemaConfig {
  schemas: readonly SchemaDefinition[];
}

// The wire types already leave `translatable` off `reference`/`references`/`schema`/`schemas`. The explicit
// `never` is still needed: excess-property checks don't reach a const-inferred `defineField`
// argument, so without it a stray `translatable` alongside `schemas` would compile.
type FieldInputOf<F> = F extends { kind: 'option' | 'options' }
  ? Omit<DeepReadonly<F>, 'source'> & { readonly source: string | EnumDefinition }
  : F extends { kind: 'schema' | 'schemas' }
    ? Omit<DeepReadonly<F>, 'schemas'> & {
        readonly schemas: readonly (string | ComponentDefinition)[];
        readonly translatable?: never;
      }
    : F extends { kind: 'reference' | 'references' }
      ? DeepReadonly<F> & { readonly translatable?: never }
      : DeepReadonly<F>;

/**
 * A field as authored: `option`/`options` source and `schema`/`schemas` schemas accept by-value refs.
 * `defineSchema` and `defineField` both refuse a property the field's `kind` does not have (e.g.
 * `maxLength` on a `number` field) and a missing required one; raw literals and `defineField`
 * results are accepted interchangeably (see ADR 008).
 */
export type SchemaFieldInput = FieldInputOf<SchemaField>;

/** Authoring input for defineEnum: type is injected by the helper. */
export interface EnumDefinitionInput extends SchemaDeprecatable {
  id: string;
  displayName?: string;
  description?: string;
  labels?: readonly string[];
  values?: readonly SchemaEnumValue[];
}

/** Authoring input for defineSchema. */
export interface ComponentDefinitionInput extends SchemaDeprecatable {
  id: string;
  type: 'root' | 'node';
  displayName?: string;
  description?: string;
  labels?: readonly string[];
  previewField?: string;
  fields?: readonly SchemaFieldInput[];
}

type NormalizeRef<S> = S extends { readonly id: infer Id extends string } ? Id : S;
type NormalizeRefs<A> = A extends readonly unknown[] ? { -readonly [K in keyof A]: NormalizeRef<A[K]> } : A;
type NormalizeField<F> = Prettify<
  Omit<F, 'source' | 'schemas'> &
    (F extends { source: infer S } ? { source: NormalizeRef<S> } : unknown) &
    (F extends { schemas: infer A } ? { schemas: NormalizeRefs<A> } : unknown)
>;

// `deprecated: true` is kept as a literal: a field that allows only deprecated nodes is never required (see `infer.ts`).
// Not for a `boolean`, which is true or false: the brackets keep it from being taken apart into both.
type Deprecation<TDeprecated> = { deprecatedDescription?: string } & ([TDeprecated] extends [true]
  ? { deprecated: true }
  : { deprecated?: boolean });

type DefinedEnum<TId extends string, TValues, TDeprecated> = Prettify<
  {
    id: TId;
    type: 'enum';
    displayName?: string;
    description?: string;
    labels?: readonly string[];
  } & Deprecation<TDeprecated> &
    (TValues extends readonly unknown[] ? { values: TValues } : unknown)
>;

type DefinedComponent<TId extends string, TType extends 'root' | 'node', TFields, TDeprecated> = Prettify<
  {
    id: TId;
    type: TType;
    displayName?: string;
    description?: string;
    labels?: readonly string[];
    previewField?: string;
  } & Deprecation<TDeprecated> &
    (TFields extends readonly unknown[] ? { fields: { -readonly [K in keyof TFields]: NormalizeField<TFields[K]> } } : unknown)
>;

/**
 * Define an `enum` schema. Identity function apart from injecting `type: 'enum'`;
 * exists to preserve literal types for inference.
 *
 * - `id` — unique schema id; also what `option`/`options` fields reference via `source`
 * - `values` — the fixed option set; each `{ name, value }` becomes one selectable option, and
 *   every `value` across the config becomes part of `InferEnum`'s literal union. A value with `deprecated: true` stays
 *   in it, and in the content that has it, but editors can not choose it any more
 * - `deprecated` — the enum is on its way out: the fields that use it keep working, and the Localess schema editor
 *   offers it to no other
 *
 * @param definition the enum definition (id, values, optional display metadata)
 * @returns the definition with `type: 'enum'`, literal types preserved
 *
 * @example
 * const Status = defineEnum({
 *   id: 'Status',
 *   values: [
 *     { name: 'Draft', value: 'draft' },
 *     { name: 'Published', value: 'published' },
 *   ],
 * });
 */
/* @__NO_SIDE_EFFECTS__ */
export function defineEnum<
  const TId extends string,
  const TValues extends readonly SchemaEnumValue[] | undefined = undefined,
  const TDeprecated extends boolean | undefined = undefined,
>(definition: {
  id: TId;
  displayName?: string;
  description?: string;
  labels?: readonly string[];
  deprecated?: TDeprecated;
  deprecatedDescription?: MessageOf<TDeprecated>;
  values?: TValues & StrictValues<TValues>;
}): DefinedEnum<TId, TValues, TDeprecated> {
  return { ...definition, type: 'enum' } as DefinedEnum<TId, TValues, TDeprecated>;
}

/**
 * Define a single field, narrowing it to the extras valid for its `kind` and catching a stray
 * property from the wrong kind at the call site (e.g. `maxLength` on a `number` field), as
 * `defineSchema` does for a bare field literal in its `fields`. Optional: `defineSchema`
 * accepts raw field literals and `defineField(...)` results interchangeably in the same `fields`
 * array. A near-identity function like `defineEnum`/`defineSchema` — by-value ref normalization
 * (`source`, `schemas`) still happens exclusively in `defineSchema`, applied uniformly regardless
 * of a field's origin. See `docs/decisions/008-schema-package.md`.
 *
 * Every `kind` accepts `name` (required), plus `displayName?`, `required?`, `description?`,
 * `deprecated?` (the field is on its way out, and marked in the editor; not together with `required: true`), `deprecatedDescription?`
 * (what to use instead) and — except on `reference` / `references` / `schema` / `schemas`, which the
 * Localess editor never translates — `translatable?`. Kind-specific extras:
 * - `text` / `textarea` / `richtext` / `markdown` — `minLength?`, `maxLength?`
 * - `number` — `minValue?`, `maxValue?`
 * - `date` / `datetime` — `minDate?`, `maxDate?`, in the field's own format (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`)
 * - `color` / `boolean` / `link` — no extras
 * - `option` — `source` (required: an `enum` definition from `defineEnum`, or its id)
 * - `options` — `source` (required, same as `option`), `minValues?`, `maxValues?`
 * - `reference` / `references` — `path?`
 * - `asset` / `assets` — `fileType?` (the one file type the editor's picker offers)
 * - `references` / `assets` / `schemas` — also `minValues?`, `maxValues?`
 * - `schema` / `schemas` — `schemas` (required: the allowed `node` definitions from `defineSchema`,
 *   or their ids — the Localess editor offers exactly these, so an empty list leaves the field unusable)
 *
 * Full field-kind reference, including the type each kind infers to: `docs/field-kinds.md` in this package.
 *
 * @param field the field definition; `kind` selects which extra properties are allowed
 * @returns the field unchanged, with `name`/`kind`/extras narrowed to their literal types
 *
 * @example
 * defineField({ name: 'title', kind: 'text', required: true, maxLength: 100 });
 * @example
 * defineField({ name: 'status', kind: 'option', source: Status }); // Status = defineEnum(...)
 * @example
 * defineField({ name: 'blocks', kind: 'schemas', schemas: [Button] }); // Button = defineSchema(...)
 */
/* @__NO_SIDE_EFFECTS__ */
export function defineField<
  const TKind extends SchemaFieldKind,
  const TName extends string,
  const TField extends Omit<Extract<SchemaFieldInput, { kind: TKind }>, 'name' | 'kind'> = Omit<
    Extract<SchemaFieldInput, { kind: TKind }>,
    'name' | 'kind'
  >,
>(
  field: { kind: TKind; name: TName } & TField & OnlyKeysOf<TField, TKind> & DeprecationRules<TField>
): Prettify<{ name: TName; kind: TKind } & TField> {
  return field as Prettify<{ name: TName; kind: TKind } & TField>;
}

// The rules of `deprecated`, as the helpers check them. Not a union of the two states in @localess/model: a field literal
// whose `kind` is one of two (`kind: isLong ? 'textarea' : 'text'`) would fit neither. Each is `unknown` unless it is
// broken: an optional property here would refuse every literal that has none. A `deprecated` whose value nobody knows here
// (a `boolean`) breaks both. A field that is one of two (`flag ? a : b`) is left to `validate()`.

/** Named for the compiler's message, "'true' is not assignable to 'true & DeprecatedFieldCannotBeRequired'". */
interface DeprecatedFieldCannotBeRequired {
  readonly removeRequired: never;
}
/** As above: "'string' is not assignable to 'string & MessageNeedsDeprecatedTrue'". */
interface MessageNeedsDeprecatedTrue {
  readonly addDeprecated: never;
}
// Localess refuses both together.
type NotRequiredWhenDeprecated<F> = F extends { readonly deprecated: infer D; readonly required: infer R }
  ? [true, true] extends [D, R]
    ? { readonly required: DeprecatedFieldCannotBeRequired }
    : unknown
  : unknown;
// Nobody would see it.
type MessageOnlyWhenDeprecated<T> = T extends { readonly deprecatedDescription: string }
  ? T extends { readonly deprecated: true }
    ? unknown
    : { readonly deprecatedDescription: MessageNeedsDeprecatedTrue }
  : unknown;
// The message of a schema or an enum. Refused only where `deprecated` is known to be off: in a definition typed as a whole
// (`ComponentDefinitionInput`, a spread of a defined one) it is a `boolean`, and has to fit.
type MessageOf<TDeprecated> = [TDeprecated] extends [false | undefined] ? MessageNeedsDeprecatedTrue : string;
type DeprecationRules<F> = NotRequiredWhenDeprecated<F> & MessageOnlyWhenDeprecated<F>;
type StrictValues<TValues> = { [I in keyof TValues]: MessageOnlyWhenDeprecated<TValues[I]> };

// Excess-property checks don't reach what is inferred: a literal inside a const-inferred array, or a `defineField`
// argument once one property of its kind is there (`fileType` with `maxValues` on an `asset`). So the keys a field's
// kind does not declare are typed `never`.
type FieldKeysOf<K> = K extends SchemaFieldKind ? keyof Extract<SchemaFieldInput, { kind: K }> : never;
// Conditional, so that it takes no part in inferring `F`: the mapped type alone would infer a `schemas` list as mutable.
type OnlyKeysOf<F, K> = [Exclude<keyof F, FieldKeysOf<K>>] extends [never]
  ? unknown
  : { readonly [P in Exclude<keyof F, FieldKeysOf<K>>]: never };
type StrictFields<TFields> = {
  [I in keyof TFields]: TFields[I] extends { kind: infer K } ? OnlyKeysOf<TFields[I], K> & DeprecationRules<TFields[I]> : unknown;
};

/** Union of a schema's own field names; falls back to plain `string` when `fields` is omitted. */
type FieldNameOf<TFields> = TFields extends readonly { name: infer N extends string }[] ? N : string;

/**
 * Define a `root` (content type) or `node` (nested component) schema.
 * Normalizes by-value references (enum in `source`, components in `schemas`) to their id strings;
 * the returned type keeps those ids as literals for inference.
 *
 * - `id` — unique schema id; also the `_schema` value on its inferred content type, and what
 *   `schema`/`schemas` fields reference via `schemas`
 * - `type` — `'root'` for a fetchable content type, `'node'` for a nested component only reachable
 *   through another schema's `schema`/`schemas` field
 * - `previewField` — name of one of this schema's own fields, shown as its preview label in the
 *   Localess editor; restricted to the field names in `fields` (falls back to plain `string`
 *   when `fields` is omitted)
 * - `deprecated` — the schema is on its way out: its documents or blocks can still be edited and published, and
 *   editors can add no new ones. `deprecatedDescription` says what to use instead
 * - `fields` — ordered list of `defineField(...)` results and/or raw field literals; see
 *   `defineField` for the per-kind property reference
 *
 * @param definition the schema definition; `type` selects `root` or `node`
 * @returns the definition with references normalized to id strings, literal types preserved
 * @throws Error on duplicate field names — a programming error, not a validation concern
 *
 * @example
 * const Button = defineSchema({
 *   id: 'Button',
 *   type: 'node',
 *   previewField: 'label',
 *   fields: [defineField({ name: 'label', kind: 'text', required: true })],
 * });
 */
/* @__NO_SIDE_EFFECTS__ */
export function defineSchema<
  const TId extends string,
  const TType extends 'root' | 'node',
  const TFields extends readonly SchemaFieldInput[] | undefined = undefined,
  const TDeprecated extends boolean | undefined = undefined,
>(definition: {
  id: TId;
  type: TType;
  displayName?: string;
  description?: string;
  labels?: readonly string[];
  previewField?: FieldNameOf<TFields>;
  deprecated?: TDeprecated;
  deprecatedDescription?: MessageOf<TDeprecated>;
  fields?: TFields & StrictFields<TFields>;
}): DefinedComponent<TId, TType, TFields, TDeprecated> {
  const seen = new Set<string>();
  const fields = definition.fields?.map(field => {
    if (seen.has(field.name)) {
      throw new Error(`[localess/schema] Duplicate field name '${field.name}' in schema '${definition.id}'`);
    }
    seen.add(field.name);
    const out: Record<string, unknown> = { ...field };
    if ('source' in field && typeof field.source === 'object' && field.source !== null) {
      out.source = field.source.id;
    }
    if ('schemas' in field && Array.isArray(field.schemas)) {
      out.schemas = field.schemas.map(ref => (typeof ref === 'object' && ref !== null ? ref.id : ref));
    }
    return out;
  });
  return { ...definition, ...(fields ? { fields } : {}) } as unknown as DefinedComponent<TId, TType, TFields, TDeprecated>;
}

/**
 * Register schemas into a config — the unit the CLI pushes and type inference resolves against.
 *
 * @param config object with the full list of schema definitions
 * @returns the config unchanged, literal types preserved
 * @throws Error on duplicate schema ids
 */
/* @__NO_SIDE_EFFECTS__ */
export function defineConfig<const T extends { schemas: readonly SchemaDefinition[] }>(config: T): T {
  const seen = new Set<string>();
  for (const schema of config.schemas) {
    if (seen.has(schema.id)) {
      throw new Error(`[localess/schema] Duplicate schema id '${schema.id}' in config`);
    }
    seen.add(schema.id);
  }
  return config;
}

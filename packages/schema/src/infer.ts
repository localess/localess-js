import type { ContentAsset, ContentLink, ContentReference, ContentRichText } from '@localess/model';
import type { SchemaEnumValue } from '@localess/model';

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type SchemasOf<C> = C extends { schemas: readonly (infer D)[] } ? D : never;
type FindById<C, Id> = Extract<SchemasOf<C>, { id: Id }>;
type EnumValuesUnion<E> = E extends { values: readonly SchemaEnumValue[] }
  ? E extends { values: readonly { value: infer V extends string }[] }
    ? V
    : string
  : string;

/** Literal union of an `enum` definition's values (falls back to `string` when values are absent). */
export type InferEnum<E> = EnumValuesUnion<E>;

// `option`/`options` source resolution: an unresolved source id degrades to string, matching the
// behavior of the CLI's existing codegen when a schema reference can't be resolved.
type ResolveEnum<Id extends string, C> = [FindById<C, Id>] extends [never] ? string : EnumValuesUnion<FindById<C, Id>>;

// `schema`/`schemas`: the allow-list is exactly what the Localess editor offers. An empty or absent
// list (rejected by `validate`) degrades to the minimal block shape.
type AllowedIds<F> = F extends { schemas: readonly (infer Id extends string)[] } ? Id : never;
type ResolveSchemaContent<F, C> = [AllowedIds<F>] extends [never] ? { _id: string; _schema: string } : ContentByIds<AllowedIds<F>, C>;
type ContentByIds<Id extends string, C> = Id extends unknown ? InferContent<FindById<C, Id>, C> : never;

type FieldValue<F, C> = F extends { kind: 'text' | 'textarea' | 'markdown' | 'color' | 'date' | 'datetime' }
  ? string
  : F extends { kind: 'number' }
    ? number
    : F extends { kind: 'boolean' }
      ? boolean
      : F extends { kind: 'richtext' }
        ? ContentRichText
        : F extends { kind: 'link' }
          ? ContentLink
          : F extends { kind: 'asset' }
            ? ContentAsset
            : F extends { kind: 'assets' }
              ? ContentAsset[]
              : F extends { kind: 'reference' }
                ? ContentReference
                : F extends { kind: 'references' }
                  ? ContentReference[]
                  : F extends { kind: 'option'; source: infer S extends string }
                    ? ResolveEnum<S, C>
                    : F extends { kind: 'options'; source: infer S extends string }
                      ? ResolveEnum<S, C>[]
                      : F extends { kind: 'schema' }
                        ? ResolveSchemaContent<F, C>
                        : F extends { kind: 'schemas' }
                          ? ResolveSchemaContent<F, C>[]
                          : unknown;

type FieldsOf<S> = S extends { fields: readonly (infer F)[] } ? F : never;
type DeprecatedIds<C> = SchemasOf<C> extends infer D ? (D extends { id: infer Id extends string; deprecated: true } ? Id : never) : never;
// Whether something not deprecated can fill the field: a value of its enum, or a schema it allows. `true` for a field of
// another kind, or when that can't be told.
type HasChoice<F, C> = F extends { kind: 'option' | 'options'; source: infer S extends string }
  ? FindById<C, S> extends { values: readonly [infer V, ...infer Rest] }
    ? [Exclude<V | Rest[number], { deprecated: true }>] extends [never]
      ? false
      : true
    : true
  : F extends { kind: 'schema' | 'schemas' }
    ? [AllowedIds<F>] extends [never]
      ? true
      : [AllowedIds<F>] extends [DeprecatedIds<C>]
        ? false
        : true
    : true;
// A deprecated field is never required (the editor lets it be emptied), nor one that only deprecated ones could fill.
type IsRequired<F, C> = F extends { required: true } ? (F extends { deprecated: true } ? false : HasChoice<F, C>) : false;
type RequiredFieldNames<S, C> =
  FieldsOf<S> extends infer F ? (F extends { name: infer N extends string } ? (IsRequired<F, C> extends true ? N : never) : never) : never;
type OptionalFieldNames<S, C> =
  FieldsOf<S> extends infer F ? (F extends { name: infer N extends string } ? (IsRequired<F, C> extends true ? never : N) : never) : never;
type FieldByName<S, N> = Extract<FieldsOf<S>, { name: N }>;

type FieldsObject<S, C> = Prettify<
  { [N in RequiredFieldNames<S, C>]: FieldValue<FieldByName<S, N>, C> } & {
    [N in OptionalFieldNames<S, C>]?: FieldValue<FieldByName<S, N>, C>;
  }
>;

/** Content type of a single `root`/`node` definition, resolved against config C. */
export type InferContent<S, C> = S extends { type: 'root' | 'node'; id: infer Id extends string }
  ? Prettify<{ _id: string; _schema: Id } & FieldsObject<S, C>>
  : never;

// Guarded with the [X] extends [never] tuple trick: checking `never extends { id: infer Id
// extends string }` directly (non-distributively, since Extract<...> isn't a naked type param
// here) is vacuously true, and an infer with no candidate to match falls back to its constraint
// (`string`) rather than `never` — so an empty extraction must be special-cased before the infer.
type RootIds<C> = [Extract<SchemasOf<C>, { type: 'root' }>] extends [never]
  ? never
  : Extract<SchemasOf<C>, { type: 'root' }> extends { id: infer Id extends string }
    ? Id
    : never;

/** Union of the content types of every `root` schema in config C. */
export type InferContentData<C> = ContentByIds<RootIds<C>, C>;

/**
 * Wire model for Localess schemas. Every value here uses the exact strings the Localess
 * backend stores and serves, so definitions round-trip through pull/push without mapping.
 */

/** Schema kind: `root` = content type, `node` = nested component, `enum` = fixed option set. */
export type SchemaType = 'root' | 'node' | 'enum';

/** Field kind discriminator — exact backend enum values. */
export type SchemaFieldKind =
  | 'text'
  | 'textarea'
  | 'richtext'
  | 'markdown'
  | 'number'
  | 'color'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'option'
  | 'options'
  | 'link'
  | 'reference'
  | 'references'
  | 'asset'
  | 'assets'
  | 'schema'
  | 'schemas';

/** Restriction for `asset`/`assets` fields. */
export type AssetFileType = 'any' | 'image' | 'video' | 'text' | 'audio' | 'application';

/** Mixed into what can be on its way out: a schema, a field and an enum's value. */
export type SchemaDeprecatable = {
  /**
   * On its way out: it keeps working where content uses it, and is not offered for new use, while that content is moved
   * elsewhere. Needs Localess 5.4.0.
   */
  deprecated?: boolean;
  /** What editors and developers read while it is `deprecated`, e.g. what to use instead. At most 250 characters. */
  deprecatedDescription?: string;
};

/** A single named value of an `enum` schema. */
export type SchemaEnumValue = SchemaDeprecatable & {
  name: string;
  value: string;
};

/** Properties shared by every schema field kind. */
export type SchemaFieldBase = SchemaDeprecatable & {
  name: string;
  kind: SchemaFieldKind;
  displayName?: string;
  required?: boolean;
  description?: string;
};

/**
 * Mixed into the field kinds that can hold a value per locale. `reference`, `references`,
 * `schema` and `schemas` don't: the Localess editor never translates them, and nested blocks
 * translate their own fields.
 */
export type SchemaFieldTranslatable = {
  /** Holds a value per locale. */
  translatable?: boolean;
};

export type SchemaFieldText = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'text';
    minLength?: number;
    maxLength?: number;
  };

export type SchemaFieldTextarea = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'textarea';
    minLength?: number;
    maxLength?: number;
  };

export type SchemaFieldRichText = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'richtext';
    minLength?: number;
    maxLength?: number;
  };

export type SchemaFieldMarkdown = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'markdown';
    minLength?: number;
    maxLength?: number;
  };

export type SchemaFieldNumber = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'number';
    minValue?: number;
    maxValue?: number;
  };

export type SchemaFieldColor = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'color';
  };

export type SchemaFieldDate = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'date';
  };

export type SchemaFieldDateTime = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'datetime';
  };

export type SchemaFieldBoolean = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'boolean';
  };

export type SchemaFieldSchema = SchemaFieldBase & {
  kind: 'schema';
  /** Allowed `node` schema ids. The Localess editor offers only these; when absent or empty, no block can be added. */
  schemas?: string[];
};

export type SchemaFieldSchemas = SchemaFieldBase & {
  kind: 'schemas';
  /** Allowed `node` schema ids. The Localess editor offers only these; when absent or empty, no block can be added. */
  schemas?: string[];
};

export type SchemaFieldOption = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'option';
    /** Id of the `enum` schema providing the options. */
    source: string;
  };

export type SchemaFieldOptions = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'options';
    /** Id of the `enum` schema providing the options. */
    source: string;
    minValues?: number;
    maxValues?: number;
  };

export type SchemaFieldLink = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'link';
  };

export type SchemaFieldReference = SchemaFieldBase & {
  kind: 'reference';
  path?: string;
};

export type SchemaFieldReferences = SchemaFieldBase & {
  kind: 'references';
  path?: string;
};

export type SchemaFieldAsset = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'asset';
    /** The one file type the editor's picker offers; absent, any file. */
    fileType?: AssetFileType;
  };

export type SchemaFieldAssets = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'assets';
    /** The one file type the editor's picker offers; absent, any file. */
    fileType?: AssetFileType;
  };

/** Discriminated union of every field kind. */
export type SchemaField =
  | SchemaFieldText
  | SchemaFieldTextarea
  | SchemaFieldRichText
  | SchemaFieldMarkdown
  | SchemaFieldNumber
  | SchemaFieldColor
  | SchemaFieldDate
  | SchemaFieldDateTime
  | SchemaFieldBoolean
  | SchemaFieldSchema
  | SchemaFieldSchemas
  | SchemaFieldOption
  | SchemaFieldOptions
  | SchemaFieldLink
  | SchemaFieldReference
  | SchemaFieldReferences
  | SchemaFieldAsset
  | SchemaFieldAssets;

/** Field kinds that accept `translatable` — every kind except `reference`, `references`, `schema` and `schemas`. */
export type TranslatableSchemaFieldKind = Exclude<SchemaFieldKind, 'reference' | 'references' | 'schema' | 'schemas'>;

/** Export (wire) representation of a `root`/`node` schema — matches the Localess backend SchemaExport. */
export type SchemaComponentExport = SchemaDeprecatable & {
  id: string;
  type: 'root' | 'node';
  displayName?: string;
  description?: string;
  labels?: string[];
  previewField?: string;
  fields?: SchemaField[];
};

/** Export (wire) representation of an `enum` schema. */
export type SchemaEnumExport = SchemaDeprecatable & {
  id: string;
  type: 'enum';
  displayName?: string;
  description?: string;
  labels?: string[];
  values?: SchemaEnumValue[];
};

/** Export (wire) representation of any schema. */
export type SchemaExport = SchemaComponentExport | SchemaEnumExport;

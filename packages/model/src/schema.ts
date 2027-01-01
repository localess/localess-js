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

/** Mixed into `text`, `textarea`, `richtext` and `markdown`: how long the text is, in characters. */
export type SchemaFieldLengthLimits = {
  /** The fewest characters. */
  minLength?: number;
  /** The most characters. */
  maxLength?: number;
};

/** Mixed into `number`. */
export type SchemaFieldNumberLimits = {
  /** The smallest value allowed. */
  minValue?: number;
  /** The largest value allowed. */
  maxValue?: number;
};

/** Mixed into `date` and `datetime`, in the field's own format: `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` for a `datetime`. */
export type SchemaFieldDateLimits = {
  /** The earliest value allowed. */
  minDate?: string;
  /** The latest value allowed. */
  maxDate?: string;
};

/** Mixed into the kinds that hold a list: `options`, `references`, `assets` and `schemas`. Leave one out for no limit. */
export type SchemaFieldEntryLimits = {
  /** The fewest entries, once there is one: `required` is the rule for an empty list. */
  minValues?: number;
  /** The most entries. */
  maxValues?: number;
};

export type SchemaFieldText = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldLengthLimits & {
    kind: 'text';
  };

export type SchemaFieldTextarea = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldLengthLimits & {
    kind: 'textarea';
  };

export type SchemaFieldRichText = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldLengthLimits & {
    kind: 'richtext';
  };

export type SchemaFieldMarkdown = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldLengthLimits & {
    kind: 'markdown';
  };

export type SchemaFieldNumber = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldNumberLimits & {
    kind: 'number';
  };

export type SchemaFieldColor = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'color';
  };

export type SchemaFieldDate = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldDateLimits & {
    kind: 'date';
  };

export type SchemaFieldDateTime = SchemaFieldBase &
  SchemaFieldTranslatable &
  SchemaFieldDateLimits & {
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

export type SchemaFieldSchemas = SchemaFieldBase &
  SchemaFieldEntryLimits & {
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
  SchemaFieldTranslatable &
  SchemaFieldEntryLimits & {
    kind: 'options';
    /** Id of the `enum` schema providing the options. */
    source: string;
  };

export type SchemaFieldLink = SchemaFieldBase &
  SchemaFieldTranslatable & {
    kind: 'link';
  };

export type SchemaFieldReference = SchemaFieldBase & {
  kind: 'reference';
  path?: string;
};

export type SchemaFieldReferences = SchemaFieldBase &
  SchemaFieldEntryLimits & {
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
  SchemaFieldTranslatable &
  SchemaFieldEntryLimits & {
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

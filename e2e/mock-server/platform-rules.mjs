// The Localess platform's rules for the Management API, bundled from the Localess platform repository (MIT License,
// Copyright (c) 2020 Lessify GmbH) at commit
// 919b95e2c517333c8cce5b97750a8234fa0a42a5d880665fcefc1d05a9e6dda6
// Do not edit it here: run `node scripts/update-platform-rules.mjs [path to the platform checkout]`.
import { z } from "zod";
// packages/shared/src/models/schema.model.ts
var SchemaType = /* @__PURE__ */ function(SchemaType) {
	SchemaType["ROOT"] = "root";
	SchemaType["NODE"] = "node";
	SchemaType["ENUM"] = "enum";
	return SchemaType;
}({});
/**
* A schema's name (the App API, the push and the web dialog check the same rule): a letter
* first, then letters, digits, `-`, `_` and `.`, a letter or digit last; 2 to {@link SCHEMA_NAME_MAX_LENGTH} characters;
* and taking a type name ({@link schemaTypeName}) that no other schema of the space takes, in any case, and that does
* not start with {@link RESERVED_SCHEMA_PREFIX}.
*/
var SCHEMA_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
/**
* The start of every type name Localess gives its own types: the fixed components of the generated OpenAPI spec
* (`LocalessContent`) and the types the CLI's `type generate` declares (`LocalessContentAsset`). No schema can take one, so
* Localess can add a type without a clash.
*/
var RESERVED_SCHEMA_PREFIX = "Localess";
/**
* The name a schema's types and components take (the CLI's `type generate` and `schema pull`, the SDKs' component
* names): `-`, `_` and `.` separate words, and every word starts upper case, as the name does. `hero-banner`,
* `hero_banner`, `heroBanner` and `HeroBanner` all take `HeroBanner`.
*/
var schemaTypeName = (name) => name.replace(/[-_.]+([a-zA-Z0-9])/g, (_, c) => c.toUpperCase()).replace(/^[a-z]/, (c) => c.toUpperCase());
/**
* Of `names`, the first other than `name` that takes the same type name ({@link schemaTypeName}), in any case: macOS and
* Windows take `HeroCard.tsx` and `Herocard.tsx` for one file.
*/
var schemaTypeNameClash = (name, names) => {
	const typeName = schemaTypeName(name).toLowerCase();
	for (const it of names) if (it !== name && schemaTypeName(it).toLowerCase() === typeName) return it;
};
/**
* Whether the name's type name ({@link schemaTypeName}) starts with {@link RESERVED_SCHEMA_PREFIX}. Compared as written:
* `localess-hero` is reserved, `locales-switcher` (`LocalesSwitcher`) is not.
*/
var isReservedSchemaName = (name) => schemaTypeName(name).startsWith(RESERVED_SCHEMA_PREFIX);
var SchemaFieldKind = /* @__PURE__ */ function(SchemaFieldKind) {
	SchemaFieldKind["TEXT"] = "text";
	SchemaFieldKind["TEXTAREA"] = "textarea";
	SchemaFieldKind["RICH_TEXT"] = "richtext";
	SchemaFieldKind["MARKDOWN"] = "markdown";
	SchemaFieldKind["NUMBER"] = "number";
	SchemaFieldKind["COLOR"] = "color";
	SchemaFieldKind["DATE"] = "date";
	SchemaFieldKind["DATETIME"] = "datetime";
	SchemaFieldKind["BOOLEAN"] = "boolean";
	SchemaFieldKind["OPTION"] = "option";
	SchemaFieldKind["OPTIONS"] = "options";
	SchemaFieldKind["LINK"] = "link";
	SchemaFieldKind["REFERENCE"] = "reference";
	SchemaFieldKind["REFERENCES"] = "references";
	SchemaFieldKind["ASSET"] = "asset";
	SchemaFieldKind["ASSETS"] = "assets";
	SchemaFieldKind["SCHEMA"] = "schema";
	SchemaFieldKind["SCHEMAS"] = "schemas";
	return SchemaFieldKind;
}({});
/** Field kinds that can never be translatable. */
var UNTRANSLATABLE_FIELD_KINDS = /* @__PURE__ */ new Set([
	"reference",
	"references",
	"schema",
	"schemas"
]);
/**
* Whether a field holds a value per locale. Always false for REFERENCE, REFERENCES, SCHEMA and
* SCHEMAS, even when stored data still carries a leftover `translatable` flag on them.
* @param {SchemaField} field schema field
* @return {boolean} true when the field is translatable
*/
function isFieldTranslatable(field) {
	return !UNTRANSLATABLE_FIELD_KINDS.has(field.kind) && "translatable" in field && field.translatable === true;
}
var AssetFileType = /* @__PURE__ */ function(AssetFileType) {
	AssetFileType["ANY"] = "any";
	AssetFileType["IMAGE"] = "image";
	AssetFileType["VIDEO"] = "video";
	AssetFileType["TEXT"] = "text";
	AssetFileType["AUDIO"] = "audio";
	AssetFileType["APPLICATION"] = "application";
	return AssetFileType;
}({});
var SCHEMA_FIELD_RANGES = [
	[
		"minLength",
		"maxLength",
		true
	],
	[
		"minValue",
		"maxValue",
		false
	],
	[
		"minValues",
		"maxValues",
		true
	]
];
/**
* A field's impossible ranges, one rule for the push, the App API and the schema editor (and @localess/schema's
* `validate()`, `field/invalid-range`): a minimum is at most its maximum, and `minLength`, `maxLength`,
* `minValues` and `maxValues` are whole numbers, not negative. Takes any object, as the editor's form values are untyped.
*/
function schemaFieldRangeProblems(field) {
	const problems = [];
	const valueOf = (key) => {
		const value = field[key];
		return typeof value === "number" ? value : void 0;
	};
	for (const [minKey, maxKey, count] of SCHEMA_FIELD_RANGES) {
		const min = valueOf(minKey);
		const max = valueOf(maxKey);
		if (count) {
			if (min !== void 0 && min < 0) problems.push({
				kind: "negative",
				key: minKey,
				message: `Field ${minKey} (${min}) is negative`
			});
			if (max !== void 0 && max < 0) problems.push({
				kind: "negative",
				key: maxKey,
				message: `Field ${maxKey} (${max}) is negative`
			});
			for (const [key, value] of [[minKey, min], [maxKey, max]]) if (value !== void 0 && !Number.isInteger(value)) problems.push({
				kind: "fraction",
				key,
				message: `Field ${key} (${value}) is not a whole number`
			});
		}
		if (min !== void 0 && max !== void 0 && min > max) problems.push({
			kind: "order",
			key: minKey,
			message: `Field ${minKey} (${min}) is greater than ${maxKey} (${max}): no value can satisfy both`
		});
	}
	return problems;
}
/** Field kinds whose value can be a schema's preview (`previewField`): one short value. */
var SCHEMA_PREVIEW_FIELD_KINDS = [
	"text",
	"textarea",
	"number",
	"color",
	"date",
	"datetime",
	"boolean",
	"option",
	"options"
];
// packages/shared/src/models/schema.zod.ts
var FIELD_NAME_PATTERN = /^[a-z]+[a-zA-Z0-9_]*[a-zA-Z0-9]+$/;
var RESERVED_FIELD_NAMES = ["_id", "_schema"];
/**
* A schema's name, one rule for every way one is made (App API create and rename, the push): what a pull reads
* always pushes again. `SCHEMA_NAME_PATTERN` (`schema.model.ts`) says what it is.
*/
var zSchemaName = z.string().min(2).max(50).regex(SCHEMA_NAME_PATTERN, "Schema names start with a letter, then letters, digits, -, _ and ., and end with a letter or digit").refine((name) => !isReservedSchemaName(name), { message: `Schema names starting with ${RESERVED_SCHEMA_PREFIX} are reserved` });
var schemaTypeSchema = z.enum(SchemaType);
/** A schema's display name: the push, the imports, the App API, the editor and `validate()` take the same. */
var zSchemaDisplayName = z.string().max(50);
/** A schema's description, as `zSchemaDisplayName`. */
var zSchemaDescription = z.string().max(250);
/** A schema label, as `zSchemaDisplayName`; the imports alone also take one with spaces (see `schemaBaseSchema`). */
var zSchemaLabel = z.string().min(2).max(50).regex(/^\S+$/, "Labels have no spaces");
var schemaBaseSchema = z.object({
	id: zSchemaName,
	type: schemaTypeSchema,
	displayName: zSchemaDisplayName.optional(),
	description: zSchemaDescription.optional(),
	labels: z.array(z.string().min(2).max(50)).optional()
});
var schemaEnumValueSchema = z.object({
	name: z.string(),
	value: z.string()
});
/**
* An enum value as the App API and the push take it: `name` (what editors see) 1-50 characters without spaces around,
* `value` (what content stores) 1-50 characters of `SCHEMA_ENUM_VALUE_PATTERN`. Imports take any strings
* (`schemaEnumValueSchema`), so an export made before these rules imports again.
*/
var zSchemaEnumValue = z.object({
	name: z.string().min(1).max(50).refine((it) => it.trim() === it, "Enum value names have no spaces around"),
	value: z.string().min(1).max(50).regex(/^[a-zA-Z]([a-zA-Z0-9-_]*[a-zA-Z0-9])?$/, "Enum values start with a letter, hold letters, digits, - or _, and end with a letter or digit")
});
/** The issues of an enum's values under `path`: each one against `zSchemaEnumValue`, and a `value` used twice. */
function addEnumValueIssues(ctx, values, path) {
	const seen = /* @__PURE__ */ new Set();
	values?.forEach((it, index) => {
		for (const issue of zSchemaEnumValue.safeParse(it).error?.issues ?? []) ctx.addIssue({
			code: "custom",
			path: [
				...path,
				index,
				...issue.path.map((key) => typeof key === "symbol" ? String(key) : key)
			],
			message: issue.message
		});
		if (seen.has(it.value)) ctx.addIssue({
			code: "custom",
			path: [
				...path,
				index,
				"value"
			],
			message: `Enum value '${it.value}' is used twice`
		});
		seen.add(it.value);
	});
}
var schemaFieldKindSchema = z.enum(SchemaFieldKind);
var schemaFieldBaseSchema = z.object({
	name: z.string().min(2).max(30).regex(FIELD_NAME_PATTERN).refine((name) => !name.includes("_i18n_"), { message: "Field name must not contain _i18n_" }).refine((name) => !RESERVED_FIELD_NAMES.some((it) => it.toLowerCase() === name.toLowerCase()), { message: "Reserved field name" }),
	kind: schemaFieldKindSchema,
	displayName: z.string().max(30).optional(),
	required: z.boolean().optional(),
	description: z.string().max(250).optional(),
	deprecated: z.boolean().optional(),
	deprecatedDescription: z.string().max(250).optional()
});
var schemaFieldTranslatableBaseSchema = schemaFieldBaseSchema.extend({ translatable: z.boolean().optional() });
var schemaFieldTextSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.TEXT),
	minLength: z.number().optional(),
	maxLength: z.number().optional()
});
var schemaFieldTextareaSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.TEXTAREA),
	minLength: z.number().optional(),
	maxLength: z.number().optional()
});
var schemaFieldRichTextSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.RICH_TEXT),
	minLength: z.number().optional(),
	maxLength: z.number().optional()
});
var schemaFieldMarkdownSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.MARKDOWN),
	minLength: z.number().optional(),
	maxLength: z.number().optional()
});
var schemaFieldNumberSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.NUMBER),
	minValue: z.number().optional(),
	maxValue: z.number().optional()
});
var schemaFieldColorSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.COLOR) });
var schemaFieldDateSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.DATE) });
var schemaFieldDateTimeSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.DATETIME) });
var schemaFieldBooleanSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.BOOLEAN) });
var schemaFieldSchemasSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.SCHEMAS),
	schemas: z.array(z.string()).optional()
});
var schemaFieldSchemaSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.SCHEMA),
	schemas: z.array(z.string()).optional()
});
var schemaFieldOptionSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.OPTION),
	source: z.string()
});
var schemaFieldOptionsSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.OPTIONS),
	source: z.string(),
	minValues: z.number().optional(),
	maxValues: z.number().optional()
});
var schemaFieldLinkSchema = schemaFieldTranslatableBaseSchema.extend({ kind: z.literal(SchemaFieldKind.LINK) });
var schemaFieldReferenceSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.REFERENCE),
	path: z.string().optional()
});
var schemaFieldReferencesSchema = schemaFieldBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.REFERENCES),
	path: z.string().optional()
});
var assetFileTypeSchema = z.enum(AssetFileType);
var schemaEnumSchema = schemaBaseSchema.extend({
	type: z.literal(SchemaType.ENUM),
	values: z.array(schemaEnumValueSchema).optional()
});
var schemaFieldAssetSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.ASSET),
	fileType: assetFileTypeSchema.optional()
});
var schemaFieldAssetsSchema = schemaFieldTranslatableBaseSchema.extend({
	kind: z.literal(SchemaFieldKind.ASSETS),
	fileType: assetFileTypeSchema.optional()
});
/** Told apart by `kind`, so that a refused field answers the rule of its kind it breaks, not that no kind fits. */
var schemaFieldSchema = z.discriminatedUnion("kind", [
	schemaFieldTextSchema,
	schemaFieldTextareaSchema,
	schemaFieldRichTextSchema,
	schemaFieldMarkdownSchema,
	schemaFieldNumberSchema,
	schemaFieldColorSchema,
	schemaFieldDateSchema,
	schemaFieldDateTimeSchema,
	schemaFieldBooleanSchema,
	schemaFieldSchemaSchema,
	schemaFieldSchemasSchema,
	schemaFieldOptionSchema,
	schemaFieldOptionsSchema,
	schemaFieldLinkSchema,
	schemaFieldReferenceSchema,
	schemaFieldReferencesSchema,
	schemaFieldAssetSchema,
	schemaFieldAssetsSchema
], { error: `Field kind must be one of: ${Object.values(SchemaFieldKind).join(", ")}` });
var schemaComponentSchema = schemaBaseSchema.extend({
	type: z.literal([SchemaType.ROOT, SchemaType.NODE]),
	previewField: z.string().optional(),
	fields: z.array(schemaFieldSchema).optional()
});
/** Told apart by `type`, as {@link schemaFieldSchema} by `kind`. */
var schemaSchema = z.discriminatedUnion("type", [schemaComponentSchema, schemaEnumSchema], { error: `Schema type must be one of: ${Object.values(SchemaType).join(", ")}` });
var zSchemaExportArraySchema = z.array(schemaSchema);
function addRangeIssues(ctx, field, path) {
	for (const problem of schemaFieldRangeProblems(field)) ctx.addIssue({
		code: "custom",
		path: [...path, problem.key],
		message: problem.message
	});
}
/**
* `POST /api/management/v1/spaces/:spaceId/schemas`: creates and updates only (schemas left out are kept). Strict, so
* the pre-5.0.0 `type` and `dryRun` keys are refused rather than ignored: an older CLI's dry run must never write.
* Push only: a SCHEMA/SCHEMAS field must allow at least one schema, or the editor can add no block; and a field's
* range must be one a value can satisfy (`schemaFieldRangeProblems`); a label has no spaces (`zSchemaLabel`); and an
* enum's values are valid (`zSchemaEnumValue`), none twice. Imports keep accepting such fields, labels and values, since
* existing spaces and their exports may already hold them.
*/
var zSchemaPush = z.strictObject({ schemas: zSchemaExportArraySchema }).superRefine((push, ctx) => {
	push.schemas.forEach((schema, schemaIndex) => {
		schema.labels?.forEach((label, labelIndex) => {
			if (!zSchemaLabel.safeParse(label).success) ctx.addIssue({
				code: "custom",
				path: [
					"schemas",
					schemaIndex,
					"labels",
					labelIndex
				],
				message: `Label '${label}' has spaces`
			});
		});
		if (schema.type === SchemaType.ENUM) addEnumValueIssues(ctx, schema.values, [
			"schemas",
			schemaIndex,
			"values"
		]);
		if (!("fields" in schema)) return;
		schema.fields?.forEach((field, fieldIndex) => {
			if ((field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) && !field.schemas?.length) ctx.addIssue({
				code: "custom",
				path: [
					"schemas",
					schemaIndex,
					"fields",
					fieldIndex,
					"schemas"
				],
				message: `${field.kind} field '${field.name}' must allow at least one schema`
			});
			addRangeIssues(ctx, field, [
				"schemas",
				schemaIndex,
				"fields",
				fieldIndex
			]);
		});
	});
});
z.enum(SchemaType).optional();
z.strictObject({
	name: zSchemaName,
	type: z.enum(SchemaType),
	displayName: zSchemaDisplayName.optional()
});
z.strictObject({
	displayName: zSchemaDisplayName.optional(),
	description: zSchemaDescription.optional(),
	labels: z.array(zSchemaLabel).optional(),
	previewField: z.string().max(200).optional(),
	fields: z.array(schemaFieldSchema).optional(),
	values: z.array(schemaEnumValueSchema).optional()
}).superRefine((update, ctx) => {
	update.fields?.forEach((field, index) => addRangeIssues(ctx, field, ["fields", index]));
	addEnumValueIssues(ctx, update.values, ["values"]);
});
z.strictObject({ fields: z.array(schemaFieldSchema).optional() });
z.strictObject({ name: zSchemaName });
// packages/shared/src/models/content.model.ts
/** A block (`{ _id, _schema, … }`); one stored before `_schema` existed carries only the legacy `schema` key. */
function isContentBlock(arg) {
	if (typeof arg !== "object" || arg === null || Array.isArray(arg)) return false;
	const block = arg;
	return typeof block["_id"] === "string" && (typeof block["_schema"] === "string" || typeof block["schema"] === "string");
}
// packages/shared/src/content.ts
/**
* Schema id of a stored block. Blocks saved before `_schema` existed carry it only under the
* legacy `schema` key, which is read as a fallback and never served.
*/
function contentSchemaId(content) {
	return content._schema || content["schema"];
}
/**
* Whether `value` is a block `field` holds: its schema is one the field lists (`schemas`) and a NODE of the space.
* Any other block, one of a schema taken off the list or deleted since, is not served; the editor keeps it, flagged, until removed.
*/
function isListedBlock(field, value, schemas) {
	if (!isContentBlock(value)) return false;
	const schemaId = contentSchemaId(value);
	return (field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) && !!field.schemas?.includes(schemaId) && schemas.get(schemaId)?.type === SchemaType.NODE;
}
/**
* The values of the ENUM an `OPTION`/`OPTIONS` field takes its values from. `undefined` for any other field, and when
* the space has no such ENUM: then nothing says which values are gone, and every value is kept.
*/
function enumValuesOf(field, schemas) {
	if (field.kind !== SchemaFieldKind.OPTION && field.kind !== SchemaFieldKind.OPTIONS) return void 0;
	const source = schemas.get(field.source);
	return source?.type === SchemaType.ENUM ? new Set((source.values ?? []).map((it) => it.value)) : void 0;
}
/**
* An `OPTION`/`OPTIONS` field's value without the values its ENUM no longer has (deleted, or renamed since): an
* `OPTION` keeps its value or has none (`undefined`), an `OPTIONS` list keeps the values still listed, and has none
* when it held only such values. Any other field's value is returned as it is.
*/
function listedOptionValue(field, value, schemas) {
	const values = enumValuesOf(field, schemas);
	if (!values || value === void 0) return value;
	if (field.kind === SchemaFieldKind.OPTION) return typeof value === "string" && values.has(value) ? value : void 0;
	if (!Array.isArray(value)) return void 0;
	const list = value;
	const kept = list.filter((it) => typeof it === "string" && values.has(it));
	return kept.length === 0 && list.length > 0 ? void 0 : kept;
}
/**
* Whether a `LINK`, `REFERENCE` or `ASSET` field's value points nowhere: an object without a `uri`, as the editor
* used to save a field nobody filled when another field changed. It is no value: never served, and never stored again.
*/
function isEmptyPointer(field, value) {
	if (field.kind !== SchemaFieldKind.LINK && field.kind !== SchemaFieldKind.REFERENCE && field.kind !== SchemaFieldKind.ASSET) return false;
	if (!value || typeof value !== "object" || Array.isArray(value)) return false;
	const uri = value.uri;
	return typeof uri !== "string" || uri === "";
}
/** A field's value as served: none for an empty pointer (`isEmptyPointer`), and options only their enum still has. */
function servedValue(field, value, schemas) {
	return isEmptyPointer(field, value) ? void 0 : listedOptionValue(field, value, schemas);
}
// packages/shared/src/schema-loss.ts
/** What decides how a field's value is read: one block, a list of blocks, or a value of its own. */
function shapeOf(field) {
	if (field.kind === SchemaFieldKind.SCHEMA) return "block";
	return field.kind === SchemaFieldKind.SCHEMAS ? "blocks" : "value";
}
/**
* What `after` no longer serves of the fields in `before`, in their order: a field that is gone (deleted or renamed: the
* same here, a new name starts empty), one that changed between a value, a block and a list of blocks, and each schema a
* block field no longer lists.
*/
function fieldLosses(before, after) {
	const byName = new Map(after.map((it) => [it.name, it]));
	return before.flatMap((field) => {
		const next = byName.get(field.name);
		if (!next) return [{
			reason: "field-removed",
			field: field.name
		}];
		if (shapeOf(next) !== shapeOf(field)) return [{
			reason: "kind-changed",
			field: field.name
		}];
		return blockSchemas(field).filter((it) => !blockSchemas(next).includes(it)).map((it) => ({
			reason: "schema-unlisted",
			field: field.name,
			schema: it
		}));
	});
}
function blockSchemas(field) {
	return field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS ? field.schemas ?? [] : [];
}
/** The blocks of `holder` in `field` that are served. */
function servedBlocks(holder, field, schemas) {
	const value = holder[field.name];
	return (shapeOf(field) === "block" ? [value] : shapeOf(field) === "blocks" && Array.isArray(value) ? value : []).filter((it) => isListedBlock(field, it, schemas));
}
/** Whether `holder` serves a value for `field`, in any locale: an empty text or list is none. */
function servesValue(holder, field, schemas) {
	const localised = `${field.name}_i18n_`;
	return Object.keys(holder).some((key) => {
		if (key !== field.name && !(isFieldTranslatable(field) && key.startsWith(localised))) return false;
		const value = servedValue(field, holder[key], schemas);
		return value !== void 0 && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);
	});
}
/**
* Which of `losses` (`fieldLosses` of schema `name`) take something out of `content`: out of the content itself, when
* it is of that schema, or a served block of it at any depth. `schemas` as they are before the change. Without
* recursion: nothing limits how deep blocks nest.
*/
function lossesIn(content, name, losses, schemas) {
	const fieldsOf = (schema) => schema && "fields" in schema ? schema.fields ?? [] : [];
	const changed = new Map(fieldsOf(schemas.get(name)).map((it) => [it.name, it]));
	const left = new Set(losses);
	const holders = [content];
	for (let holder = holders.pop(); holder && left.size; holder = holders.pop()) {
		if (contentSchemaId(holder) === name) for (const loss of left) {
			const field = changed.get(loss.field);
			if (!field) continue;
			const blocks = servedBlocks(holder, field, schemas);
			if (loss.schema ? blocks.some((it) => contentSchemaId(it) === loss.schema) : blocks.length > 0 || shapeOf(field) === "value" && servesValue(holder, field, schemas)) left.delete(loss);
		}
		for (const field of fieldsOf(schemas.get(contentSchemaId(holder)))) for (const it of servedBlocks(holder, field, schemas)) holders.push(it);
	}
	return losses.filter((it) => !left.has(it));
}
// packages/shared/src/models/common.zod.ts
/**
* A boolean sent as text (a query parameter, an environment variable): exactly `true` or `false`, lowercase; anything
* else is refused. Not `z.coerce.boolean()`, which reads `"false"` as `true` (any non-empty string is).
*/
var zBoolean = z.stringbool({
	truthy: ["true"],
	falsy: ["false"],
	case: "sensitive"
});
/** A schema's or translation's labels. */
var zLabels = z.array(z.string().max(200)).max(100);
z.string().trim().max(2048).refine((value) => {
	try {
		const url = new URL(value.replace(/\{[^{}]*\}/g, "x"));
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}, "Preview URLs must be absolute http(s) URLs");
// packages/shared/src/models/page.zod.ts
/**
* The query of a paginated endpoint: `page` (0-based), `size` (1 … 100), `sort` (one of `fields`, `defaultSort` when
* absent) and `direction` (`asc` | `desc`, `defaultDirection` when absent). Numbers are read from query strings.
* `.extend()` it with the endpoint's filters.
*/
function zPageable(fields, defaultSort, defaultDirection = "asc") {
	return z.object({
		page: z.coerce.number().int().min(0).default(0),
		size: z.coerce.number().int().min(1).max(100).default(20),
		sort: z.enum(fields).default(defaultSort),
		direction: z.enum(["asc", "desc"]).default(defaultDirection)
	});
}
/**
* A filter taking several values, each one of `values`: the parameter repeated (`status=failed&status=finished`), which
* the query parser reads as an array, or once, read as a string. Always an array once parsed.
*/
function zMultiValue(values) {
	return z.union([z.enum(values), z.array(z.enum(values)).min(1).max(values.length)]).transform((it) => Array.isArray(it) ? it : [it]);
}
/**
* `?search=`, the search of a paged list: trimmed, at most 200 characters; empty or only spaces is no search
* (`undefined`). What it matches is the endpoint's (a case-insensitive "contains" over the fields it names).
*/
var zSearch = z.string().trim().max(200).transform((it) => it || void 0).optional();
// packages/shared/src/models/translation.model.ts
/**
* A translation key: a letter first, then letters, digits, `-`, `_` or `.`, ending in a letter or digit (the nested
* JSON format splits keys on `.`). Checked where a key is created or renamed; keys imported from Firebase are kept as
* they are.
*/
var TRANSLATION_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
/** The longest value of one locale, on every write. */
var TRANSLATION_VALUE_MAX_LENGTH = 1e4;
function isTranslationKey(key) {
	return key.length <= 150 && TRANSLATION_KEY_PATTERN.test(key);
}
/** What the translation list sorts by: the key (the default), when created, when last changed. */
var TRANSLATION_SORT_FIELDS = [
	"key",
	"createdAt",
	"updatedAt"
];
/** A key's status across the space's locales: a value in every one, in some, in none. */
var TRANSLATION_STATUSES = [
	"translated",
	"partially_translated",
	"untranslated"
];
/** A key's status in one locale (`?locale=`): a non-blank value, or none. */
var LOCALE_STATUSES = ["translated", "untranslated"];
// packages/shared/src/models/translation-file.ts
/** The two shapes of a translation file: `{ "nav.home": "Home" }`, or `{ "nav": { "home": "Home" } }`. Keys are stored flat. */
var TRANSLATION_FILE_FORMATS = ["flat", "nested"];
// packages/shared/src/models/translation.zod.ts
/** A key a translation is created with or renamed to (`isTranslationKey`). */
var zTranslationKey = z.string().refine(isTranslationKey, { message: "Must start with a letter, end with a letter or digit, and use only letters, digits, -, _ and . (at most 150)" });
var zTranslationValue = z.string().max(TRANSLATION_VALUE_MAX_LENGTH);
var zTranslationActionValues = z.record(z.string(), zTranslationValue.min(1));
/** `POST /api/management/v1/spaces/:spaceId/translations/:locale/create`: new keys, with this locale's value. */
var zTranslationValuesCreate = z.object({ values: zTranslationActionValues });
/** `POST /api/management/v1/spaces/:spaceId/translations/:locale/update`: this locale's value of existing keys. */
var zTranslationValuesUpdate = z.object({ values: zTranslationActionValues });
/** `POST /api/management/v1/spaces/:spaceId/translations/delete`: whole keys, in every locale, whatever their form. */
var zTranslationKeysDelete = z.object({ keys: z.array(z.string().min(1)).min(1) });
var zDescription = z.string().max(2e3);
z.strictObject({
	key: zTranslationKey,
	locales: z.record(z.string(), zTranslationValue),
	labels: zLabels.optional(),
	description: zDescription.optional()
});
z.strictObject({
	labels: zLabels.optional(),
	description: zDescription.optional()
});
z.strictObject({ value: zTranslationValue });
z.strictObject({
	sourceLocale: z.string().min(1).max(64),
	targetLocale: z.string().min(1).max(64),
	overwrite: z.boolean().default(false),
	after: z.uuid().optional()
}).refine((it) => it.sourceLocale !== it.targetLocale, {
	path: ["targetLocale"],
	message: "Choose another locale than the source"
});
z.object({
	format: z.enum(TRANSLATION_FILE_FORMATS).default("flat"),
	missing: zBoolean.default(false)
});
z.strictObject({
	locale: z.string().min(1).max(64),
	values: zTranslationActionValues
}).extend({ replace: z.boolean() });
z.strictObject({ key: zTranslationKey });
/**
* What both views of the Translations page filter by, the same on the list and the tree: `search` (the key, or the value
* in `locale`; case-insensitive contains), `key` (this key in any letter case: the add and rename dialogs' check), `label` (repeated:
* any of them), `status` (repeated: across the space's locales) and `localeStatus` (in `locale`).
*/
var zTranslationFilter = {
	search: zSearch,
	key: z.string().max(150).optional(),
	locale: z.string().min(1).max(64).optional(),
	label: z.union([z.string().max(200), z.array(z.string().max(200)).max(100)]).transform((it) => Array.isArray(it) ? it : [it]).optional(),
	status: zMultiValue(TRANSLATION_STATUSES).optional(),
	localeStatus: zMultiValue(LOCALE_STATUSES).optional()
};
zPageable(TRANSLATION_SORT_FIELDS, "key").extend(zTranslationFilter);
zPageable(["name"], "name").extend({
	...zTranslationFilter,
	parent: z.string().min(1).max(150).optional()
});
// packages/shared/src/locales.ts
/**
* Locales Google Cloud Translation accepts.
*
* Split by direction because the v3 API models support per direction - `SupportedLanguage` carries
* `supportSource` and `supportTarget`, and they are allowed to differ. Google currently documents
* its set as any-to-any, so every code below is bidirectional and the two one-way lists are empty.
* They exist so a language we later observe to be one-way is a one-line move rather than a
* restructure, and so the two call sites stop being interchangeable by accident.
*
* The server validates translation requests against these sets; the UI offers the same ones.
*/
var GCP_BIDIRECTIONAL_LOCALES = [
	"ab",
	"ace",
	"ach",
	"af",
	"ak",
	"alz",
	"am",
	"ar",
	"as",
	"awa",
	"ay",
	"az",
	"ba",
	"ban",
	"bbc",
	"be",
	"bem",
	"bew",
	"bg",
	"bho",
	"bik",
	"bm",
	"bn",
	"br",
	"bs",
	"bts",
	"btx",
	"bua",
	"ca",
	"ceb",
	"cgg",
	"chm",
	"ckb",
	"cnh",
	"co",
	"crh",
	"crs",
	"cs",
	"cv",
	"cy",
	"da",
	"de",
	"din",
	"doi",
	"dov",
	"dv",
	"dz",
	"ee",
	"el",
	"en",
	"eo",
	"es",
	"et",
	"eu",
	"fa",
	"ff",
	"fi",
	"fil",
	"tl",
	"fj",
	"fr",
	"fr-CA",
	"fr-FR",
	"fy",
	"ga",
	"gaa",
	"gd",
	"gl",
	"gn",
	"gom",
	"gu",
	"ha",
	"haw",
	"hi",
	"hil",
	"hmn",
	"hr",
	"hrx",
	"ht",
	"hu",
	"hy",
	"id",
	"ig",
	"ilo",
	"is",
	"it",
	"iw",
	"he",
	"ja",
	"jw",
	"jv",
	"ka",
	"kk",
	"km",
	"kn",
	"ko",
	"kri",
	"ktu",
	"ku",
	"ky",
	"la",
	"lb",
	"lg",
	"li",
	"lij",
	"lmo",
	"ln",
	"lo",
	"lt",
	"ltg",
	"luo",
	"lus",
	"lv",
	"mai",
	"mak",
	"mg",
	"mi",
	"min",
	"mk",
	"ml",
	"mn",
	"mni-Mtei",
	"mr",
	"ms",
	"ms-Arab",
	"mt",
	"my",
	"ne",
	"new",
	"nl",
	"no",
	"nr",
	"nso",
	"nus",
	"ny",
	"oc",
	"om",
	"or",
	"pa",
	"pa-Arab",
	"pag",
	"pam",
	"pap",
	"pl",
	"ps",
	"pt",
	"pt-BR",
	"pt-PT",
	"qu",
	"rn",
	"ro",
	"rom",
	"ru",
	"rw",
	"sa",
	"scn",
	"sd",
	"sg",
	"shn",
	"si",
	"sk",
	"sl",
	"sm",
	"sn",
	"so",
	"sq",
	"sr",
	"ss",
	"st",
	"su",
	"sv",
	"sw",
	"szl",
	"ta",
	"te",
	"tet",
	"tg",
	"th",
	"ti",
	"tk",
	"tn",
	"tr",
	"ts",
	"tt",
	"ug",
	"uk",
	"ur",
	"uz",
	"vi",
	"xh",
	"yi",
	"yo",
	"yua",
	"yue",
	"zh-CN",
	"zh-TW",
	"zu"
];
/** Accepted only as a translation source. Empty until Google is observed to have one. */
var GCP_SOURCE_ONLY_LOCALES = [];
/** Accepted only as a translation target. Empty until Google is observed to have one. */
var GCP_TARGET_ONLY_LOCALES = [];
[...GCP_BIDIRECTIONAL_LOCALES, ...GCP_SOURCE_ONLY_LOCALES];
[...GCP_BIDIRECTIONAL_LOCALES, ...GCP_TARGET_ONLY_LOCALES];
AssetFileType.AUDIO, AssetFileType.TEXT, AssetFileType.IMAGE, AssetFileType.VIDEO, AssetFileType.APPLICATION;
[
	{
		id: "deepl",
		category: "translation",
		name: "DeepL",
		description: "High-quality machine translation for the most used languages",
		helpUrl: "https://www.deepl.com/your-account/keys",
		lockEnv: ["DEEPL_API_KEY"],
		fields: [{
			key: "apiKey",
			label: "API key",
			type: "secret",
			env: "DEEPL_API_KEY"
		}]
	},
	{
		id: "google-translate",
		category: "translation",
		name: "Google Cloud Translation",
		description: "Machine translation for over a hundred languages through your Google Cloud project",
		helpUrl: "https://console.cloud.google.com/iam-admin/serviceaccounts",
		lockEnv: ["GOOGLE_CLOUD_PROJECT"],
		fields: [{
			key: "serviceAccount",
			label: "Service account key (JSON)",
			type: "file",
			accept: ".json,application/json"
		}, {
			key: "location",
			label: "Location",
			type: "text",
			default: "global",
			optional: true,
			env: "LOCALESS_GOOGLE_TRANSLATE_LOCATION"
		}]
	},
	{
		id: "unsplash",
		category: "assets",
		name: "Unsplash",
		description: "Pick free stock photos straight into Assets",
		helpUrl: "https://unsplash.com/oauth/applications",
		lockEnv: ["UNSPLASH_API_KEY"],
		fields: [{
			key: "apiKey",
			label: "Access Key",
			type: "secret",
			env: "UNSPLASH_API_KEY"
		}]
	}
].map((it) => it.id);
// apps/server/src/shared/utils/labels.utils.ts
/**
* Returns true if two optional string arrays contain the same elements (order-insensitive).
* Both undefined and empty-array are treated as equivalent.
* @param {string[] | undefined} a - first labels array
* @param {string[] | undefined} b - second labels array
* @return {boolean} true if both arrays contain the same elements
*/
function isLabelsEqual(a, b) {
	if (!a && !b) return true;
	if (!a || !b) return false;
	if (a.length !== b.length) return false;
	return [...a].sort().join(",") === [...b].sort().join(",");
}
// apps/server/src/shared/utils/stable-json.ts
/**
* Deterministic JSON serialization: object keys sorted recursively, array order preserved.
* Used for change detection so semantically identical schemas compare equal
* regardless of the key order the client serialized them with.
* @param {unknown} value value to serialize
* @return {string} stable JSON string
*/
function stableStringify(value) {
	return JSON.stringify(sortKeysDeep(value));
}
/**
* Recursively sort object keys.
* @param {unknown} value value to normalize
* @return {unknown} normalized value
*/
function sortKeysDeep(value) {
	if (Array.isArray(value)) return value.map(sortKeysDeep);
	if (value !== null && typeof value === "object") {
		const record = value;
		const out = {};
		for (const key of Object.keys(record).sort()) out[key] = sortKeysDeep(record[key]);
		return out;
	}
	return value;
}
// apps/server/src/shared/utils/schema.utils.ts
/** One problem of a reference: the schema it names is missing, or of another type than the field needs. */
function referenceProblem(target, types, wanted) {
	return types.has(target) ? `'${target}', which is not ${wanted === SchemaType.ENUM ? "an" : "a"} ${wanted} schema` : `'${target}', which does not exist`;
}
/** The problems of one field's references: blocks (`schemas`) must be NODE schemas, options (`source`) an ENUM. */
function fieldReferenceProblems(field, types) {
	if (field.kind === SchemaFieldKind.SCHEMA || field.kind === SchemaFieldKind.SCHEMAS) return (field.schemas ?? []).filter((it) => types.get(it) !== SchemaType.NODE).map((it) => ({
		target: it,
		problem: `field '${field.name}' allows ${referenceProblem(it, types, SchemaType.NODE)}`
	}));
	if ((field.kind === SchemaFieldKind.OPTION || field.kind === SchemaFieldKind.OPTIONS) && types.get(field.source) !== SchemaType.ENUM) return [{
		target: field.source,
		problem: `field '${field.name}' takes its options from ${referenceProblem(field.source, types, SchemaType.ENUM)}`
	}];
	return [];
}
/** Why `previewField` can not be the preview: not a field of the schema, or of a kind that can not be one. */
function previewFieldProblem(previewField, fields) {
	if (!previewField) return void 0;
	const field = fields.find((it) => it.name === previewField);
	if (!field) return `preview field '${previewField}' is not a field of the schema`;
	if (!SCHEMA_PREVIEW_FIELD_KINDS.includes(field.kind)) return `preview field '${previewField}' is a ${field.kind} field, which can not be a preview`;
}
/**
* The rules across a ROOT/NODE schema's fields, against `types` (every schema of the space by name, as it will be):
* field names unique (case-sensitive), the preview one of its fields of a previewable kind, blocks (`schemas`) NODE
* schemas, options (`source`) an ENUM. Answers the problems, empty when there are none.
*/
function checkSchemaFields(schema, types) {
	const fields = schema.fields ?? [];
	const names = fields.map((it) => it.name);
	const problems = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))].map((name) => `field '${name}' is defined more than once`);
	const preview = previewFieldProblem(schema.previewField, fields);
	if (preview) problems.push(preview);
	for (const field of fields) problems.push(...fieldReferenceProblems(field, types).map((it) => it.problem));
	return problems;
}
/**
* Convert a stored schema into its export representation (no timestamps, no absent optionals). Exports, the SDK
* and Code as Source identify a schema by its name, carried as `id`.
* @param {string} id the schema's name
* @param {Schema} schema stored schema document data
* @return {SchemaExport} export representation
*/
function docSchemaToExport(id, schema) {
	if (schema.type === SchemaType.ENUM) {
		const out = {
			id,
			type: schema.type
		};
		if (schema.displayName) out.displayName = schema.displayName;
		if (schema.description) out.description = schema.description;
		if (schema.labels) out.labels = schema.labels;
		if (schema.values) out.values = schema.values;
		return out;
	}
	const out = {
		id,
		type: schema.type
	};
	if (schema.displayName) out.displayName = schema.displayName;
	if (schema.description) out.description = schema.description;
	if (schema.labels) out.labels = schema.labels;
	if (schema.previewField) out.previewField = schema.previewField;
	if (schema.fields) out.fields = schema.fields;
	return out;
}
/**
* Returns true if any imported field differs from the existing Firestore schema document.
* Compares type, displayName, description, and labels for all schema types.
* For ROOT/NODE schemas, also compares previewField and fields array (deep, key-order-insensitive).
* For ENUM schemas, also compares the values array (deep, key-order-insensitive).
* @param {Schema} existing - the current Firestore schema document
* @param {SchemaExport} imported - the schema data parsed from the import file
* @return {boolean} true if at least one field has changed
*/
function isSchemaChanged(existing, imported) {
	if (existing.type !== imported.type) return true;
	if ((existing.displayName ?? void 0) !== (imported.displayName ?? void 0)) return true;
	if ((existing.description ?? void 0) !== (imported.description ?? void 0)) return true;
	if (!isLabelsEqual(existing.labels, imported.labels)) return true;
	if ((existing.type === SchemaType.ROOT || existing.type === SchemaType.NODE) && (imported.type === SchemaType.ROOT || imported.type === SchemaType.NODE)) {
		if ((existing.previewField ?? void 0) !== (imported.previewField ?? void 0)) return true;
		if (stableStringify(existing.fields ?? []) !== stableStringify(imported.fields ?? [])) return true;
	}
	if (existing.type === SchemaType.ENUM && imported.type === SchemaType.ENUM) {
		if (stableStringify(existing.values ?? []) !== stableStringify(imported.values ?? [])) return true;
	}
	return false;
}
/** Why `name` can not be a new schema's name: it takes the type name of the schema `other`, or one that differs only in case. */
function typeNameClashMessage(name, other) {
	const [typeName, otherTypeName] = [schemaTypeName(name), schemaTypeName(other)];
	return typeName === otherTypeName ? `Schema '${name}' takes the type name ${typeName}, as the schema '${other}' does: use another name` : `Schema '${name}' takes the type name ${typeName}, which differs only in case from ${otherTypeName} of the schema '${other}': use another name`;
}
/**
* The changes a schema push would apply: creates and updates only (schemas left out of the push are kept).
* @param {Map<string, Schema>} existing current schemas keyed by name
* @param {SchemaExport[]} incoming pushed schema definitions
* @return {SchemaPushPlan} classified plan with the errors that block it
*/
function planSchemaPush(existing, incoming) {
	const creates = [];
	const updates = [];
	const unchanged = [];
	const errors = [];
	for (const schema of incoming) {
		const orig = existing.get(schema.id);
		if (!orig) creates.push(schema);
		else if (orig.type !== schema.type) errors.push(`Schema '${schema.id}': its type is ${orig.type} and can't change to ${schema.type}. Use a new name, or delete the schema in the app first.`);
		else if (isSchemaChanged(orig, schema)) updates.push(schema);
		else unchanged.push(schema.id);
	}
	const names = /* @__PURE__ */ new Set([...existing.keys(), ...incoming.map((it) => it.id)]);
	for (const schema of creates) {
		const other = schemaTypeNameClash(schema.id, names);
		if (other) errors.push(typeNameClashMessage(schema.id, other));
	}
	const types = new Map([...existing].map(([name, schema]) => [name, schema.type]));
	for (const schema of incoming) if (!types.has(schema.id)) types.set(schema.id, schema.type);
	for (const schema of [...creates, ...updates]) {
		if (schema.type === SchemaType.ENUM) continue;
		errors.push(...checkSchemaFields(schema, types).map((it) => `Schema '${schema.id}': ${it}`));
	}
	return {
		creates,
		updates,
		unchanged,
		errors
	};
}
// apps/server/src/modules/translations/utils/translation.utils.ts
/**
* The values actually stored for one locale: keys with no value, or an empty one, are left out
* rather than filled from the fallback locale the way published translation files are.
* @param {Map<string, Translation>} translations translation documents keyed by id
* @param {string} locale locale to read
* @return {Record<string, string>} stored values keyed by translation id
*/
function storedLocaleValues(translations, locale) {
	const values = {};
	for (const [id, translation] of translations) {
		const value = translation.locales[locale];
		if (value) values[id] = value;
	}
	return values;
}
/**
* The flat `{key: value}` map for one locale, filling gaps from the default locale: what the CDN API serves for a
* locale.
*/
function buildTranslationMap(rows, locale, defaultLocale) {
	const values = {};
	for (const row of rows) values[row.key] = row.locales[locale] || row.locales[defaultLocale];
	return values;
}
export { buildTranslationMap, docSchemaToExport, fieldLosses, isTranslationKey, lossesIn, planSchemaPush, storedLocaleValues, zSchemaPush, zTranslationKeysDelete, zTranslationValuesCreate, zTranslationValuesUpdate };
